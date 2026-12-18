import Foundation
import Capacitor
import GoogleSignIn

/**
 * GoogleAuth Capacitor Plugin — rewritten for GoogleSignIn-iOS v7/v8 API
 */
@objc(GoogleAuth)
public class GoogleAuth: CAPPlugin {
    var signInCall: CAPPluginCall?
    var forceAuthCode: Bool = false
    var additionalScopes: [String] = []

    // MARK: — load

    public override func load() {
        // Read configuration and set up GIDSignIn using GoogleService-Info.plist CLIENT_ID
        if let clientId = getClientIdValue() {
            let serverClientId = getServerClientIdValue()
            let config = GIDConfiguration(clientID: clientId, serverClientID: serverClientId)
            GIDSignIn.sharedInstance.configuration = config
        }

        forceAuthCode = getConfig().getBoolean("forceCodeForRefreshToken", false)

        let scopes = getConfig().getArray("scopes") as? [String] ?? ["profile", "email"]
        let defaultGranted = ["email", "profile", "openid"]
        additionalScopes = scopes.filter { !defaultGranted.contains($0) }

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleOpenUrl(_:)),
            name: Notification.Name(Notification.Name.capacitorOpenURL.rawValue),
            object: nil
        )
    }

    // MARK: — initialize (called from JS)

    @objc func initialize(_ call: CAPPluginCall) {
        // Allow JS to override clientId at runtime
        if let clientId = call.getString("clientId") ?? getClientIdValue() {
            let serverClientId = getServerClientIdValue()
            let config = GIDConfiguration(clientID: clientId, serverClientID: serverClientId)
            GIDSignIn.sharedInstance.configuration = config
        }

        let scopes = call.getArray("scopes", String.self) ?? []
        let defaultGranted = ["email", "profile", "openid"]
        additionalScopes = scopes.filter { !defaultGranted.contains($0) }

        forceAuthCode = call.getBool("grantOfflineAccess") ?? getConfig().getBoolean("forceCodeForRefreshToken", false)

        call.resolve()
    }

    // MARK: — signIn

    @objc func signIn(_ call: CAPPluginCall) {
        signInCall = call
        DispatchQueue.main.async {
            guard let presentingVc = self.bridge?.viewController else {
                call.reject("No view controller available")
                return
            }

            if GIDSignIn.sharedInstance.hasPreviousSignIn() && !self.forceAuthCode {
                GIDSignIn.sharedInstance.restorePreviousSignIn { user, error in
                    if let error = error {
                        self.signInCall?.reject(error.localizedDescription)
                        return
                    }
                    guard let user = user else {
                        self.signInCall?.reject("No user returned")
                        return
                    }
                    self.resolveSignInCallWith(user: user)
                }
            } else {
                GIDSignIn.sharedInstance.signIn(withPresenting: presentingVc) { result, error in
                    if let error = error {
                        self.signInCall?.reject(error.localizedDescription, "\((error as NSError).code)")
                        return
                    }
                    guard let user = result?.user else {
                        self.signInCall?.reject("No user returned")
                        return
                    }
                    self.resolveSignInCallWith(user: user, serverAuthCode: result?.serverAuthCode)
                }
            }
        }
    }

    // MARK: — refresh

    @objc func refresh(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let currentUser = GIDSignIn.sharedInstance.currentUser else {
                call.reject("User not logged in.")
                return
            }
            currentUser.refreshTokensIfNeeded { user, error in
                if let error = error {
                    call.reject(error.localizedDescription)
                    return
                }
                guard let user = user else {
                    call.reject("No user after token refresh")
                    return
                }
                let authData: [String: Any] = [
                    "accessToken": user.accessToken.tokenString,
                    "idToken": user.idToken?.tokenString ?? NSNull(),
                    "refreshToken": ""
                ]
                call.resolve(authData)
            }
        }
    }

    // MARK: — signOut

    @objc func signOut(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            GIDSignIn.sharedInstance.signOut()
        }
        call.resolve()
    }

    // MARK: — URL handling

    @objc func handleOpenUrl(_ notification: Notification) {
        guard let object = notification.object as? [String: Any],
              let url = object["url"] as? URL else { return }
        GIDSignIn.sharedInstance.handle(url)
    }

    // MARK: — Helpers

    func getClientIdValue() -> String? {
        if let id = getConfig().getString("iosClientId") { return id }
        if let id = getConfig().getString("clientId") { return id }
        if let path = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist"),
           let dict = NSDictionary(contentsOfFile: path) as? [String: AnyObject],
           let id = dict["CLIENT_ID"] as? String { return id }
        return nil
    }

    func getServerClientIdValue() -> String? {
        return getConfig().getString("serverClientId")
    }

    func resolveSignInCallWith(user: GIDGoogleUser, serverAuthCode: String? = nil) {
        var userData: [String: Any] = [
            "authentication": [
                "accessToken": user.accessToken.tokenString,
                "idToken": user.idToken?.tokenString ?? NSNull(),
                "refreshToken": ""
            ],
            "serverAuthCode": serverAuthCode ?? NSNull(),
            "email": user.profile?.email ?? NSNull(),
            "familyName": user.profile?.familyName ?? NSNull(),
            "givenName": user.profile?.givenName ?? NSNull(),
            "id": user.userID ?? NSNull(),
            "name": user.profile?.name ?? NSNull()
        ]
        if let imageUrl = user.profile?.imageURL(withDimension: 100)?.absoluteString {
            userData["imageUrl"] = imageUrl
        }
        signInCall?.resolve(userData)
    }
}
