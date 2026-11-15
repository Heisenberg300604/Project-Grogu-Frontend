/**
 * A short, human-readable description of the reporter's device for bug
 * reports, e.g. "Chrome 130 on Windows". Best effort from the user agent; the
 * reporter can edit it before sending.
 */
export function describeDevice(userAgent: string): string {
  const ua = userAgent || "";

  const android = /Android (\d+)/.exec(ua);
  const ios = /(?:iPhone|iPad|iPod).*?OS (\d+)_/.exec(ua);
  const os = android
    ? `Android ${android[1]}`
    : ios
      ? `iOS ${ios[1]}`
      : /Windows NT/.test(ua)
        ? "Windows"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Mac OS X/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "";

  // Order matters: Edge and Opera also say "Chrome", Chrome also says "Safari".
  const browsers: Array<[string, RegExp]> = [
    ["Edge", /Edg(?:e|A|iOS)?\/(\d+)/],
    ["Opera", /OPR\/(\d+)/],
    ["Samsung Internet", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+).*Safari/],
  ];
  let browser = "";
  for (const [name, pattern] of browsers) {
    const match = pattern.exec(ua);
    if (match) {
      browser = `${name} ${match[1]}`;
      break;
    }
  }

  if (browser && os) return `${browser} on ${os}`;
  return browser || os;
}
