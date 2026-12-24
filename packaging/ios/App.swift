import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey:Any]? = nil) -> Bool {
        let target = UIWindow(frame: UIScreen.main.bounds)
        target.rootViewController = WorkshopController()
        target.makeKeyAndVisible()
        window = target
        return true
    }
}
final class WorkshopController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var browser: WKWebView!
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "workshop")
        browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.translatesAutoresizingMaskIntoConstraints = false
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(browser)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([browser.topAnchor.constraint(equalTo:safe.topAnchor),browser.bottomAnchor.constraint(equalTo:safe.bottomAnchor),browser.leadingAnchor.constraint(equalTo:safe.leadingAnchor),browser.trailingAnchor.constraint(equalTo:safe.trailingAnchor)])
        if let url = Bundle.main.url(forResource:"index", withExtension:"html", subdirectory:"web"){
            browser.loadFileURL(url, allowingReadAccessTo:url.deletingLastPathComponent())
        }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: "共研 AI", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title:"取消",style:.cancel){ _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title:"确认",style:.default){ _ in completionHandler(true) })
        present(alert,animated:true)
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy)->Void){
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL {decisionHandler(.allow);return}
        if url.scheme=="http",url.fragment?.hasPrefix("join=GY-")==true,
            url.host?.range(of:"^(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)[0-9.]+$",options:.regularExpression) != nil {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }
    func userContentController(_ controller: WKUserContentController,didReceive message: WKScriptMessage){
        guard let info=message.body as? [String:Any] else {return}
        if info["print"] as? Bool == true {
            let printUI=UIPrintInteractionController.shared
            printUI.printFormatter=browser.viewPrintFormatter()
            printUI.present(animated:true,completionHandler:nil)
        } else if let body=info["body"] as? String, let name=info["name"] as? String {
            let path=FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
            guard ["csv","json"].contains(path.pathExtension) else{return}
            do { try body.write(to:path,atomically:true,encoding:.utf8) } catch { return }
            let share=UIActivityViewController(activityItems:[path],applicationActivities:nil)
            share.popoverPresentationController?.sourceView=view
            present(share,animated:true)
        }
    }
}
