import type { Drawer } from "@base-ui/react/drawer";

import { NavigationEditor, customizeDescription } from "@/components/navigation/NavigationEditor";
import type { SheetControl } from "@/components/navigation/NavigationSheet";
import { NavigationSheet } from "@/components/navigation/NavigationSheet";

import { destinations } from "./destinations";
import { useNavigationPreferences, usePortalContainer } from "./experiment-context";
import { defaultPreferences } from "./navigation-preferences";

export function CustomizeTabs() {
  const [preferences, updatePreferences] = useNavigationPreferences();
  const container = usePortalContainer();
  return (
    <NavigationEditor
      destinations={destinations}
      preferences={preferences}
      onChange={(next) => updatePreferences(() => next)}
      onReset={() => updatePreferences(() => defaultPreferences)}
      container={container}
    />
  );
}
const customizeSnapPoints: Drawer.Root.SnapPoint[] = [0.55, 1];

export function CustomizeSheet(control: SheetControl) {
  const container = usePortalContainer();
  return (
    <NavigationSheet
      container={container}
      {...control}
      variant="full"
      // Like an iOS sheet with medium and large detents: it opens full height and
      // can rest at about half before a further drag dismisses it.
      snapPoints={customizeSnapPoints}
      title="Customize"
      description={customizeDescription}
    >
      <CustomizeTabs />
    </NavigationSheet>
  );
}
