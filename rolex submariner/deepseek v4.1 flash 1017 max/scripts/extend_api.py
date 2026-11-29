from pathlib import Path

p = Path(r"C:\ARJUN\PROJECTS\watch\src\debug\api.ts")
s = p.read_text(encoding="utf-8")
if "setObjectVisibleByName" not in s:
    s = s.replace(
        "const setComponentVisible = (id: string, visible: boolean): void => {",
        """const setObjectVisibleByName = (name: string, visible: boolean): void => {
  const scene = runtime.debug.scene as import("three").Scene | undefined;
  if (!scene) return;
  scene.traverse((obj) => {
    if (obj.name === name) obj.visible = visible;
  });
};

const setComponentVisible = (id: string, visible: boolean): void => {""",
    )
    s = s.replace(
        "    setComponentVisible,\n    raycast:",
        "    setComponentVisible,\n    setObjectVisibleByName,\n    raycast:",
    )
    s = s.replace(
        "  setComponentVisible: (id: string, visible: boolean) => void;",
        "  setComponentVisible: (id: string, visible: boolean) => void;\n  setObjectVisibleByName: (name: string, visible: boolean) => void;",
    )
    p.write_text(s, encoding="utf-8")
    print("api extended")
else:
    print("already extended")
