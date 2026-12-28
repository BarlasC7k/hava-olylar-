// Windows masaüstü simgelerinin konumlarını okur
const { execFile } = require('child_process');
const ps = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public class D {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
 [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int id);
 [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, byte[] pt);
 [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a, bool i, int id);
 [DllImport("kernel32.dll")] static extern IntPtr VirtualAllocEx(IntPtr p, IntPtr a, int s, int t, int pr);
 [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(IntPtr p, IntPtr a, int s, int t);
 [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr p, IntPtr a, byte[] b, int s, IntPtr r);
 public static void Run() {
  SetProcessDPIAware();
  IntPtr z = IntPtr.Zero, view = FindWindowEx(FindWindowEx(z,z,"Progman",null), z, "SHELLDLL_DefView", null), w = z;
  while (view == z) { w = FindWindowEx(z,w,"WorkerW",null); if (w == z) return; view = FindWindowEx(w,z,"SHELLDLL_DefView",null); }
  IntPtr list = FindWindowEx(view, z, "SysListView32", null);
  int id; GetWindowThreadProcessId(list, out id);
  IntPtr proc = OpenProcess(0x38, false, id), mem = VirtualAllocEx(proc, z, 8, 0x1000, 4);
  int n = (int)SendMessage(list, 0x1004, z, z);
  byte[] o = new byte[8]; ClientToScreen(list, o);
  for (int i = 0; i < n; i++) {
   byte[] b = new byte[8];
   SendMessage(list, 0x1010, (IntPtr)i, mem); ReadProcessMemory(proc, mem, b, 8, z);
   Console.WriteLine((BitConverter.ToInt32(b,0) + BitConverter.ToInt32(o,0)) + "," + (BitConverter.ToInt32(b,4) + BitConverter.ToInt32(o,4)));
  }
  VirtualFreeEx(proc, mem, 0, 0x8000);
 }
}
"@
[D]::Run()
`;
module.exports = (done) => {
  if (process.platform !== 'win32') return;
  execFile('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { windowsHide: true },
    (err, out) => { if (!err) done(out.trim().split('\n').filter(Boolean).map(l => l.split(',').map(Number))); });
};
