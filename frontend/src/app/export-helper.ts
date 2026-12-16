import { exportDataGrid } from 'devextreme/excel_exporter';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';

export const rs = (n: number) => 'Rs. ' + (n ?? 0).toLocaleString();
export const dateRange = (from: string | null, to: string | null) => `${from ?? 'start'} to ${to ?? 'latest'}`;
export function exportGrid(e: any, name: string, info: string[] = []) {
  e.cancel = true;
  name = name.replace(/ /g, '_');
  if (e.format === 'xlsx') {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet(name);
    info.forEach((text, i) => (worksheet.getCell(i + 1, 1).value = text));
    exportDataGrid({
      component: e.component, worksheet, autoFilterEnabled: true,
      topLeftCell: { row: info.length + 2, column: 1 }
    }).then(() =>
      workbook.xlsx.writeBuffer().then(buffer =>
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }), `${name}.xlsx`)));
  } else {
    const doc = new jsPDF('l');
    doc.setFontSize(11);
    info.forEach((text, i) => doc.text(text, 10, 15 + i * 7));
    exportDataGridToPdf({
      jsPDFDocument: doc, component: e.component,
      topLeft: { x: 10, y: 20 + info.length * 7 }
    }).then(() => doc.save(`${name}.pdf`));
  }
}