# Maintaining the diagnosis lists

Open **DiagnosisCodes.xlsx** in Excel. **Shortlist** supplies the Body picker and the diagnosis choices offered to the AI. **Full list** supplies additional search results. Search also includes active shortlist entries.

Each row represents one code. Edit **Code** and **Description** as text. Use **Group** for a broad area, **Body** for the preferred display name, and **Body part** or **Region** for additional choices such as an individual finger or spinal level. The picker reads the names from these columns. Set **Active** to **No** to retire a code. Keep the sheet names, column headers and a single active row per code on each sheet.

Save the workbook and reopen the Diagnosis tab. Previously saved visits display the code and description the doctor confirmed at that visit.

For a hosted installation, set the backend setting `DiagnosisWorkbookPath` to a persistent copy of the workbook the clinic can edit. The default is `Config/doctorReference/Excel/DiagnosisCodes.xlsx` under the backend content root.
