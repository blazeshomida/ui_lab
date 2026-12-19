export type TabSwitchBehavior = "reset" | "restore";
export type TabReselectBehavior =
  | "pop-to-root"
  | "scroll-to-top"
  | "pop-to-root-or-scroll-to-top"
  | "none";

export type ReselectAction = "navigate" | "scroll" | "ignore";

export function reselectAction(behavior: TabReselectBehavior, atRoot: boolean): ReselectAction {
  switch (behavior) {
    case "pop-to-root":
      return atRoot ? "ignore" : "navigate";
    case "scroll-to-top":
      return "scroll";
    case "pop-to-root-or-scroll-to-top":
      return atRoot ? "scroll" : "navigate";
    case "none":
      return "ignore";
    default:
      throw new Error("Unsupported tab reselection behavior");
  }
}
