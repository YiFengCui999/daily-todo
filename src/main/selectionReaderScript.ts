export const SELECTION_READER_PS1 = String.raw`
param(
  [UInt64]$HwndPtr = 0,
  [Int32]$ProcessId = 0
)

$ErrorActionPreference = 'SilentlyContinue'

Add-Type -Language CSharp @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows;
using System.Windows.Automation;

public static class SelectionReader {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool EnumChildWindows(IntPtr hWnd, EnumProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool GetCursorPos(out POINT lpPoint);

  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int X; public int Y; }

  public static List<IntPtr> CollectWindows(IntPtr root) {
    var list = new List<IntPtr>();
    if (root != IntPtr.Zero) list.Add(root);
    EnumChildWindows(root, (h, l) => { list.Add(h); return true; }, IntPtr.Zero);
    return list;
  }

  public static POINT GetCursor() {
    POINT point;
    GetCursorPos(out point);
    return point;
  }

  public static bool ContainsPoint(AutomationElement element, POINT point) {
    if (element == null) return false;
    try {
      var rect = element.Current.BoundingRectangle;
      if (rect.IsEmpty) return false;
      return point.X >= rect.Left && point.X <= rect.Right && point.Y >= rect.Top && point.Y <= rect.Bottom;
    } catch { return false; }
  }

  public static string ReadTextSelection(AutomationElement element) {
    if (element == null) return "";
    try {
      if (element.TryGetCurrentPattern(TextPattern.Pattern, out object patternObj)) {
        var pattern = (TextPattern)patternObj;
        if (pattern.SupportedTextSelection == SupportedTextSelection.None) return "";
        var ranges = pattern.GetSelection();
        if (ranges != null && ranges.Length > 0) {
          var builder = new StringBuilder();
          foreach (TextPatternRange range in ranges) builder.Append(range.GetText(-1));
          return builder.ToString().Trim();
        }
      }
    } catch { }

    try {
      if (element.TryGetCurrentPattern(LegacyIAccessiblePattern.Pattern, out object legacyObj)) {
        var legacy = (LegacyIAccessiblePattern)legacyObj;
        var state = (int)legacy.Current.State;
        var selected = (state & 0x2) != 0;
        if (selected) return (legacy.Current.Value ?? "").Trim();
      }
    } catch { }

    return "";
  }

  public static string PickBest(string current, string candidate, POINT cursor, AutomationElement element) {
    if (string.IsNullOrWhiteSpace(candidate)) return current ?? "";
    candidate = candidate.Trim();
    if (candidate.Length == 0) return current ?? "";
    if (string.IsNullOrWhiteSpace(current)) return candidate;

    if (element != null && ContainsPoint(element, cursor)) return candidate;

    if (candidate.Length <= (current ?? "").Length) return candidate;
    return current ?? "";
  }

  public static string ReadAtCursor() {
    var point = GetCursor();
    var best = "";
    try {
      var element = AutomationElement.FromPoint(new Point(point.X, point.Y));
      var walker = TreeWalker.RawViewWalker;
      var current = element;
      for (var i = 0; i < 40 && current != null; i++) {
        var selected = ReadTextSelection(current);
        if (!string.IsNullOrWhiteSpace(selected)) {
          best = PickBest(best, selected, point, current);
        }
        current = walker.GetParent(current);
      }
    } catch { }
    return best;
  }

  public static string ReadFromWindowTree(IntPtr hwnd, POINT cursor) {
    var best = "";
    foreach (var handle in CollectWindows(hwnd)) {
      try {
        var root = AutomationElement.FromHandle(handle);
        if (root == null) continue;
        var all = root.FindAll(TreeScope.Descendants, Condition.TrueCondition);
        foreach (AutomationElement element in all) {
          var selected = ReadTextSelection(element);
          if (string.IsNullOrWhiteSpace(selected)) continue;
          best = PickBest(best, selected, cursor, element);
        }
      } catch { }
    }
    return best;
  }

  public static string ReadFromProcess(int processId, POINT cursor) {
    if (processId <= 0) return "";
    var best = "";
    try {
      var processCondition = new PropertyCondition(AutomationElement.ProcessIdProperty, processId);
      var all = AutomationElement.RootElement.FindAll(TreeScope.Subtree, processCondition);
      foreach (AutomationElement element in all) {
        if (element.Current.ProcessId != processId) continue;
        var selected = ReadTextSelection(element);
        if (string.IsNullOrWhiteSpace(selected)) continue;
        best = PickBest(best, selected, cursor, element);
      }
    } catch { }
    return best;
  }
}
"@

$cursor = [SelectionReader]::GetCursor()
$best = [SelectionReader]::ReadAtCursor()

if ($ProcessId -gt 0) {
  $best = [SelectionReader]::PickBest($best, [SelectionReader]::ReadFromProcess($ProcessId, $cursor), $cursor, $null)
}

if ([UInt64]$HwndPtr -gt 0) {
  $hwnd = [IntPtr]::new([Int64]$HwndPtr)
  $best = [SelectionReader]::PickBest($best, [SelectionReader]::ReadFromWindowTree($hwnd, $cursor), $cursor, $null)
}

if ([string]::IsNullOrWhiteSpace($best)) { exit 1 }

[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::Write($best.Trim())
exit 0
`
