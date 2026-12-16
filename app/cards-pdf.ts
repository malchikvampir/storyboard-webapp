import { createPdf } from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { Content, TableCell } from "pdfmake/interfaces";

type PdfCard = {
  title: string;
  description: string;
  details: { title: string; text: string }[];
  params: Record<string, string>;
};

type PdfParameter = { id: string; label: string };

function cardCell(card: PdfCard, parameters: PdfParameter[]): TableCell {
  const content: Content[] = [
    { text: card.title, bold: true, fontSize: 11, margin: [0, 0, 0, 5] },
    { text: card.description, color: "#41566e" },
  ];

  for (const { id, label } of parameters) {
    content.push({
      text: [{ text: `${label}: `, bold: true }, card.params[id] || "—"],
      margin: [0, 5, 0, 0],
    });
  }

  for (const detail of card.details) {
    content.push(
      { text: detail.title || "Без названия", bold: true, margin: [0, 6, 0, 2] },
      { text: detail.text || "—", color: "#41566e" },
    );
  }

  return { stack: content, border: [true, true, true, true] };
}

export async function downloadCardsPdf(cards: PdfCard[], parameters: PdfParameter[]) {
  const blankCell: TableCell = { text: "", border: [false, false, false, false] };
  const rows: Content[] = [];

  for (let index = 0; index < cards.length; index += 3) {
    const cells = cards.slice(index, index + 3).map((card) => cardCell(card, parameters));
    rows.push({
      table: {
        widths: ["*", 8, "*", 8, "*"],
        body: [[cells[0], blankCell, cells[1] ?? blankCell, blankCell, cells[2] ?? blankCell]],
      },
      layout: {
        defaultBorder: false,
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => "#c9d4df",
        vLineColor: () => "#c9d4df",
        paddingLeft: (column) => column % 2 === 0 ? 8 : 0,
        paddingRight: (column) => column % 2 === 0 ? 8 : 0,
        paddingTop: () => 8,
        paddingBottom: () => 8,
      },
      margin: [0, 0, 0, 8],
    });
  }

  const pdf = createPdf({
    pageSize: "A4",
    pageMargins: [28, 28, 28, 28],
    info: { title: "Карточки" },
    defaultStyle: { fontSize: 9, color: "#18293e" },
    content: rows,
  }, undefined, undefined, fonts);

  const filename = `cards-${new Date().toISOString().slice(0, 10)}.pdf`;
  await new Promise<void>((resolve) => pdf.download(filename, resolve));
}
