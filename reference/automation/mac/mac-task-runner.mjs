import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { AutomationError } from "../automation-error.mjs";
import { assertMacActionAllowed, validateMacPlan } from "./mac-policy.mjs";

const execFileAsync = promisify(execFile);
const defaultDataRoot = fileURLToPath(new URL("../data/generated-documents/", import.meta.url));

export class MacTaskRunner {
  constructor({ platform = process.platform, executor, dataRoot = defaultDataRoot, opener = openDocument, reviewDurationMs = 10_000 } = {}) {
    this.platform = platform;
    this.executor = executor ?? ((action) => createDocumentFile(action, { dataRoot, opener }));
    this.reviewDurationMs = reviewDurationMs;
  }

  async run(rawPlan, { onAction = async () => {}, approvedActions = [], visualReview = false } = {}) {
    if (this.platform !== "darwin") throw new AutomationError("mac_platform_required", "mac-operator requires macOS");
    const plan = validateMacPlan(rawPlan);
    const completed = [];
    for (const [index, action] of plan.actions.entries()) {
      assertMacActionAllowed(action, { confirmationApproved: approvedActions.includes(index + 1) });
      await onAction({ event_type: "mac.action_started", action_index: index + 1, action_type: action.type, app: action.app, label: action.label });
      const output = await this.executor(action);
      const record = { index: index + 1, type: action.type, app: action.app, label: action.label, status: "completed", ...output };
      completed.push(record);
      await onAction({ event_type: "mac.action_completed", ...record });
    }
    const result = {
      app: completed.at(-1)?.app ?? null,
      actions_completed: completed.length,
      actions: completed,
      checked_at: new Date().toISOString(),
    };
    if (visualReview && this.reviewDurationMs > 0) {
      await onAction({ event_type: "mac.review_ready", duration_ms: this.reviewDurationMs, app: result.app });
      await new Promise((resolve) => setTimeout(resolve, this.reviewDurationMs));
    }
    return result;
  }
}

export async function createDocumentFile(action, { dataRoot = defaultDataRoot, opener = openDocument, idFactory = randomUUID } = {}) {
  const extension = action.app === "Microsoft Word" ? "docx" : "txt";
  const filename = `neuronet-document-${idFactory()}.${extension}`;
  const outputPath = path.join(dataRoot, filename);
  try {
    await mkdir(dataRoot, { recursive: true });
    if (extension === "docx") await writeDocx(outputPath, action.content);
    else await writeFile(outputPath, `${action.content}\n`, { mode: 0o600 });
    await opener(action.app, outputPath);
    return {
      characters_written: action.content.length,
      saved: true,
      document_reference: `reference/automation/data/generated-documents/${filename}`,
    };
  } catch (error) {
    if (error instanceof AutomationError) throw error;
    throw new AutomationError("mac_execution_failed", "macOS could not create and open the approved local document");
  }
}

async function writeDocx(outputPath, content) {
  const staging = await mkdtemp(path.join(tmpdir(), "neuronet-docx-"));
  await Promise.all([
    mkdir(path.join(staging, "_rels"), { recursive: true }),
    mkdir(path.join(staging, "word/_rels"), { recursive: true }),
  ]);
  await Promise.all([
    writeFile(path.join(staging, "[Content_Types].xml"), contentTypesXml),
    writeFile(path.join(staging, "_rels/.rels"), packageRelationshipsXml),
    writeFile(path.join(staging, "word/_rels/document.xml.rels"), documentRelationshipsXml),
    writeFile(path.join(staging, "word/document.xml"), documentXml(content)),
  ]);
  await execFileAsync("/usr/bin/zip", ["-q", "-X", "-r", outputPath, "[Content_Types].xml", "_rels", "word"], {
    cwd: staging,
    timeout: 30_000,
    maxBuffer: 64 * 1024,
  });
}

async function openDocument(app, outputPath) {
  await execFileAsync("/usr/bin/open", ["-a", app, outputPath], { timeout: 30_000, maxBuffer: 64 * 1024 });
}

function documentXml(content) {
  const paragraphs = content.split(/\r?\n/).map((paragraph) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(paragraph)}</w:t></w:r></w:p>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`;
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
const packageRelationshipsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
const documentRelationshipsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;
