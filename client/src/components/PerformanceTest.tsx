import { Button, Group, Stack, Table, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconCopy } from "@tabler/icons-react";
import { confirmAction } from "../confirm";
import { t, useT, type MessageKey } from "../i18n";
import { toast } from "../notify";
import type { DiagnosisReport, DiagnosisVariant } from "../bench/diagnose";

/**
 * Teste de desempenho do mapa (B-08, fase 0): o mestre roda no próprio aparelho (também no app empacotado) e cola o
 * relatório para quem desenvolve. A cena de teste aparece para a mesa toda por cerca de um minuto e some no fim.
 */

const VARIANT_LABEL: Record<DiagnosisVariant, MessageKey> = {
  still: "perfTest.still",
  stillLight: "perfTest.stillLight",
  drag: "perfTest.drag",
  dragGesture: "perfTest.dragGesture",
  zoom: "perfTest.zoom",
  zoomGesture: "perfTest.zoomGesture",
  dragNoCopies: "perfTest.dragNoCopies",
  dragGroundOnly: "perfTest.dragGroundOnly",
  cssOnly: "perfTest.cssOnly",
  drag85: "perfTest.drag85",
  drag70: "perfTest.drag70",
  drag60: "perfTest.drag60",
  reliefDrag: "perfTest.reliefDrag",
};

/** Pergunta, fecha as Configurações (o mapa precisa ficar à vista), roda e mostra o relatório. */
export async function runPerformanceTest(closeSettings: () => void) {
  const confirmed = await confirmAction({ title: t("perfTest.title"), message: t("perfTest.confirm"), confirmLabel: t("perfTest.run") });
  if (!confirmed) return;
  closeSettings();
  toast({ kind: "info", text: t("perfTest.running") }, 4000);
  try {
    const { diagnose } = await import("../bench/diagnose");
    const report = await diagnose();
    modals.open({ title: t("perfTest.title"), size: "lg", children: <PerformanceReport report={report} /> });
  } catch (error) {
    toast({ kind: "error", text: t("perfTest.failed", { reason: error instanceof Error ? error.message : String(error) }) });
  }
}

function PerformanceReport({ report }: { report: DiagnosisReport }) {
  const translate = useT();
  const copy = () => {
    void navigator.clipboard.writeText(JSON.stringify(report, null, 2)).then(
      () => toast({ kind: "success", text: translate("perfTest.copied") }),
      () => toast({ kind: "error", text: translate("perfTest.copyFailed") }),
    );
  };
  const rows = (Object.keys(VARIANT_LABEL) as DiagnosisVariant[]).flatMap((variant) => {
    const result = report.variants[variant];
    if (!result) return [];
    return [
      <Table.Tr key={variant}>
        <Table.Td>{translate(VARIANT_LABEL[variant])}</Table.Td>
        <Table.Td>{Math.round(result.fps)}</Table.Td>
        <Table.Td>{Math.round(result.resolution * 100)}%</Table.Td>
        <Table.Td>{result.p95Ms}</Table.Td>
        <Table.Td>{result.worstMs}</Table.Td>
        <Table.Td>{result.groundMs ?? "—"}</Table.Td>
      </Table.Tr>,
    ];
  });
  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        {translate("perfTest.summary", { gpu: report.gpu ?? "?", width: report.screen.width, height: report.screen.height, cell: report.cellPx })}
      </Text>
      <Text size="sm" c="dimmed">
        {translate("perfTest.memory", {
          full: Math.round(report.memory.texturesFull + report.memory.canvasesFull),
          light: Math.round(report.memory.texturesLight + report.memory.canvasesLight),
        })}
      </Text>
      <Table verticalSpacing={4} fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{translate("perfTest.variant")}</Table.Th>
            <Table.Th>fps</Table.Th>
            <Table.Th>{translate("perfTest.resolution")}</Table.Th>
            <Table.Th>{translate("perfTest.p95")}</Table.Th>
            <Table.Th>{translate("perfTest.worst")}</Table.Th>
            <Table.Th>{translate("perfTest.ground")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{rows}</Table.Tbody>
      </Table>
      <Text size="xs" c="dimmed">
        {translate("perfTest.copyHint")}
      </Text>
      <Group justify="flex-end">
        <Button leftSection={<IconCopy size={16} />} onClick={copy}>
          {translate("perfTest.copy")}
        </Button>
      </Group>
    </Stack>
  );
}
