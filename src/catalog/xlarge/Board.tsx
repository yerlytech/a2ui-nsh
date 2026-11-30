import { Text, View, computed, type JSX } from "nsh";
import { Button } from "nsh/base";
import { BUTTON_CLASS, BUTTON_TEXT_CLASS } from "./ask";
import {
  boardCardTitle,
  boardColumns,
  boardMoveBody,
  fillParams,
  type TableBoardSpec,
  type Translate,
} from "./model";

export interface XlargeBoardProps {
  readonly testId: string;
  readonly rows: () => readonly Record<string, unknown>[];
  readonly group: () => string;
  readonly card: () => string | undefined;
  readonly groupOptions: () => unknown;
  readonly groupColumns: () => unknown;
  readonly groupColumnValue: () => string | undefined;
  readonly groupColumnLabel: () => string | undefined;
  readonly groupPrefix: () => string | undefined;
  readonly move: () => string | undefined;
  readonly moveField: () => string | undefined;
  readonly translate: Translate;
  readonly opens: () => boolean;
  readonly onOpen: (row: Record<string, unknown>) => void;
  readonly onMove: (row: Record<string, unknown>, column: string) => void;
}

function rowKey(row: Record<string, unknown>, index: number): string {
  const id = row["id"];
  return typeof id === "string" || typeof id === "number" ? `id:${id}` : `at:${index}`;
}

export function XlargeBoard(props: XlargeBoardProps): JSX.Element {
  const spec = (): TableBoardSpec => ({
    group: props.group(),
    groupOptions: props.groupOptions(),
    groupColumns: props.groupColumns(),
    groupColumnValue: props.groupColumnValue(),
    groupColumnLabel: props.groupColumnLabel(),
    groupPrefix: props.groupPrefix(),
  });
  const columns = computed(() => boardColumns(props.rows(), spec(), props.translate));
  const moveLabel = () => props.translate("list.move");
  const countLabel = (count: number): string => {
    const template = props.translate("list.column_count");
    return template === "list.column_count" ? String(count) : fillParams(template, { count });
  };
  const destinations = (row: Record<string, unknown>) =>
    columns().filter(
      (column) =>
        boardMoveBody(row, props.group(), props.move(), props.moveField(), column.value) !== undefined,
    );

  return (
    <View testID={`${props.testId}:board`} class="flex-row items-start gap-3">
      <Each of={columns()} key={(column) => column.value}>
        {(column) => (
          <View
            testID={`${props.testId}:board:column:${column().value || "ungrouped"}`}
            accessibilityLabel={`${column().label}: ${countLabel(column().count)}`}
            class="min-w-48 flex-1 gap-2 rounded-(--radius) border border-border bg-muted p-2"
          >
            <View class="flex-row items-center justify-between gap-2 px-1 py-1">
              <Text class="text-xs font-semibold text-foreground">{column().label}</Text>
              <Text class="text-xs text-muted-foreground">{countLabel(column().count)}</Text>
            </View>
            <Each
              of={props.rows()
                .map((row, index) => ({ row, key: rowKey(row, index) }))
                .filter((entry) => String(entry.row[props.group()] ?? "") === column().value)}
              key={(entry) => entry.key}
            >
              {(entry) => (
                <View
                  class="gap-2 rounded-(--radius) border border-border bg-card p-3"
                >
                  <If when={props.opens()}>
                    <Button
                      testID={`${props.testId}:card:${entry().key}`}
                      accessibilityLabel={boardCardTitle(entry().row, props.card())}
                      class="min-h-[44px] items-start justify-start rounded-(--radius) px-1 py-2 text-left hover:bg-muted focus-visible:outline-2"
                      onPress={() => props.onOpen(entry().row)}
                    >
                      <Text class="text-sm font-medium text-foreground">
                        {boardCardTitle(entry().row, props.card())}
                      </Text>
                    </Button>
                  </If>
                  <If when={!props.opens()}>
                    <Text testID={`${props.testId}:card:${entry().key}`} class="px-1 py-2 text-sm font-medium text-foreground">
                      {boardCardTitle(entry().row, props.card())}
                    </Text>
                  </If>
                  <If when={destinations(entry().row).length > 0}>
                    <View
                      testID={`${props.testId}:card:${entry().key}:move:menu`}
                      role="menu"
                      accessibilityLabel={`${moveLabel()}: ${boardCardTitle(entry().row, props.card())}`}
                      class="gap-1 rounded-(--radius) border border-border bg-background p-1"
                    >
                      <Text class="px-2 pt-1 text-xs text-muted-foreground">{moveLabel()}</Text>
                      <Each of={destinations(entry().row)} key={(destination) => destination.value}>
                        {(destination) => (
                          <Button
                            testID={`${props.testId}:card:${entry().key}:move:${destination().value || "ungrouped"}`}
                            accessibilityLabel={destination().label}
                            class={BUTTON_CLASS.secondary}
                            onPress={() => props.onMove(entry().row, destination().value)}
                          >
                            <Text class={BUTTON_TEXT_CLASS.secondary}>{destination().label}</Text>
                          </Button>
                        )}
                      </Each>
                    </View>
                  </If>
                </View>
              )}
            </Each>
          </View>
        )}
      </Each>
    </View>
  );
}
