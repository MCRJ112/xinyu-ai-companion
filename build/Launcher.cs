using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        string runtimePath = Path.Combine(baseDir, "Xinyu-Runtime.exe");

        if (!File.Exists(runtimePath))
        {
            MessageBox.Show(
                "Xinyu-Runtime.exe was not found next to this launcher.",
                "Xinyu",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return;
        }

        try
        {
            var startInfo = new ProcessStartInfo(runtimePath)
            {
                Arguments = "--no-sandbox --disable-gpu",
                WorkingDirectory = baseDir,
                UseShellExecute = false
            };
            startInfo.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            startInfo.EnvironmentVariables["ELECTRON_NO_ATTACH_CONSOLE"] = "";

            Process.Start(startInfo);
        }
        catch (Exception error)
        {
            MessageBox.Show(
                "Xinyu could not start.\n\n" + error.Message,
                "Xinyu",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }
}
