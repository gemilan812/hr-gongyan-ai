package cn.gongyan.workshop;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.*;
import android.widget.Toast;
import android.print.*;
import android.view.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class Workshop extends Activity {
  WebView view;
  byte[] pending;
  public void onCreate(Bundle bundle){
    super.onCreate(bundle);
    view=new WebView(this);
    setContentView(view);
    view.setOnApplyWindowInsetsListener((v,w)->{
      v.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());
      return w;
    });
    WebSettings s=view.getSettings();
    s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);
    s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
    view.setWebChromeClient(new WebChromeClient());
    view.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request){
        Uri u=request.getUrl();
        if(request.isForMainFrame() && "http".equals(u.getScheme()) && u.getHost()!=null &&
          u.getHost().matches("(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)[0-9.]+") && u.getUserInfo()==null &&
          u.getFragment()!=null && u.getFragment().startsWith("join=GY-")){
          try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){message("请先安装浏览器");}
        }
        return !"file:///android_asset/index.html".equals(u.toString());
      }
    });
    view.addJavascriptInterface(new LocalFiles(),"WorkshopDevice");
    view.loadUrl("file:///android_asset/index.html");
  }
  void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
  final class LocalFiles {
    @JavascriptInterface public void save(String name,String body){
      runOnUiThread(()->{
        if(!name.endsWith(".json")&&!name.endsWith(".csv"))return;
        pending=body.getBytes(StandardCharsets.UTF_8);
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(name.endsWith(".json")?"application/json":"text/csv").putExtra(Intent.EXTRA_TITLE,name);
        startActivityForResult(intent,18);
      });
    }
    @JavascriptInterface public void printPage(){
      runOnUiThread(()->((PrintManager)getSystemService(PRINT_SERVICE)).print("共研 AI",view.createPrintDocumentAdapter("会议成果"),new PrintAttributes.Builder().build()));
    }
  }
  protected void onActivityResult(int code,int result,Intent intent){
    super.onActivityResult(code,result,intent);
    if(code!=18)return;
    if(result==RESULT_OK && intent!=null && intent.getData()!=null && pending!=null)
      try(OutputStream out=getContentResolver().openOutputStream(intent.getData())){out.write(pending);message("文件已保存");}
      catch(Exception e){message("无法保存，请重新选择文件夹");}
    pending=null;
  }
  @Override public void onBackPressed(){if(view.canGoBack())view.goBack();else super.onBackPressed();}
}
