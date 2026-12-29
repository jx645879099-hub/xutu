using System;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Windows.Forms;

internal static class Launcher {
    static readonly string root = Path.GetDirectoryName(Application.ExecutablePath);
    static readonly string port = Environment.GetEnvironmentVariable("XUTU_PORT") ?? "18643";
    static readonly string url = "http://127.0.0.1:" + port + "/";
    static bool Healthy() {
        try {
            var req = (HttpWebRequest)WebRequest.Create(url+"api/ping");
            req.Timeout = 550; req.Proxy=null; req.KeepAlive=false; req.AllowAutoRedirect=false;
            using (var resp = req.GetResponse())
            using (var rd = new StreamReader(resp.GetResponseStream())) {
                var obj = new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(rd.ReadToEnd());
                return (string)obj["app"]=="xutu" && String.Equals((string)obj["root"], root, StringComparison.OrdinalIgnoreCase);
            }
        } catch { return false; }
    }
    [STAThread]
    public static int Main(string[] args) {
        bool silent = Array.IndexOf(args,"--background")>=0;
        try {
            int p;
            if (!Int32.TryParse(port,out p) || p<1 || p>65535 || port!=p.ToString()) throw new Exception("本机端口无效。");
            if(!Healthy()){
                string bin = Path.Combine(root,@"runtime\node.exe");
                if(!File.Exists(bin)) throw new Exception("找不到随附的运行环境。请将整个程序目录放在一起。");
                var info = new ProcessStartInfo(bin,"--no-warnings server.mjs");
                info.WorkingDirectory=root;
                info.CreateNoWindow=true;
                info.UseShellExecute=false;
                info.WindowStyle=ProcessWindowStyle.Hidden;
                using(var child=Process.Start(info)){
                    for(int n=0;n<45;n++){
                        Thread.Sleep(130);
                        if(Healthy()) break;
                        if(child.HasExited) break;
                    }
                }
                if(!Healthy()) throw new Exception("本地服务没有就绪。请检查端口 "+port+" 是否已被其他程序占用，或运行文件夹里的“诊断.cmd”查看原因。");
            }
            if(!silent) Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
            return 0;
        } catch(Exception e) {
            if(!silent) MessageBox.Show(e.Message, "叙图 · 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }
}
