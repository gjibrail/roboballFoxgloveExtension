export function migrateLegacyTopic(path: string): {
  prefix: string;
  legacyControllerPath?: string;
} {
  if (path.trim() === "") {
    return { prefix: "" };
  }
  const match = /^(.*)\/controller_status(\..*)?$/.exec(path.trim());
  if (!match) {
    return { prefix: "", legacyControllerPath: path };
  }
  const prefix = match[1] === "" ? "/" : match[1]!;
  return match[2] ? { prefix, legacyControllerPath: path } : { prefix };
}

export function statusTopic(
  prefix: string,
  name:
    | "controller_status"
    | "odrive_status"
    | "odrive_status_advanced"
    | "request_axis_state"
    | "access_value"
    | "reboot_message",
): string {
  const value = prefix.trim();
  if (value === "") {
    return "unconfigured";
  }
  const normalized = value.replace(/\/+$/, "") || "/";
  if (normalized !== "/" && !/^\/[a-zA-Z0-9_]+(?:\/[a-zA-Z0-9_]+)*$/.test(normalized)) {
    return "invalidPrefix";
  }
  return `${normalized === "/" ? "" : normalized}/${name}`;
}
