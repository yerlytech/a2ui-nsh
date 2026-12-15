/**
 * Headless app entry for the `nsh/base` component-host accessibility probe
 * (`host_a11y.test.tsx`); it draws hosts and a plain view with the same
 * `accessibilityDescription`, one host also hidden from accessibility.
 */

import { mount } from "nsh";
import { Text, View } from "nsh";
import { Button } from "nsh/base";

export function HostA11yProbe() {
  return (
    <View testID="root">
      <Button
        testID="host"
        accessibilityLabel="Host label"
        accessibilityDescription="Host description"
      >
        <Text>Host child</Text>
      </Button>
      <Button
        testID="hidden-host"
        accessibilityLabel="Hidden host label"
        accessibilityElementsHidden={true}
      >
        <Text>Hidden host child</Text>
      </Button>
      <Text
        testID="plain"
        accessibilityLabel="Plain label"
        accessibilityDescription="Plain description"
      >
        Plain child
      </Text>
    </View>
  );
}

mount(HostA11yProbe);
