import { AgentRuntimeError } from "./runtime-error.mjs";

export class DeterministicPlanner {
  async next({ run, skill }) {
    if (skill.id !== "product-research") throw new AgentRuntimeError("planner_skill_unsupported", `Deterministic planner does not support ${skill.id}`);
    const { url, query } = parseProductResearchGoal(run.goal);
    const completed = run.observations.filter((observation) => observation.status === "completed").length;
    if (completed === 0) return toolCall("browser.open", {}, "Open the isolated browser environment.");
    if (completed === 1) return toolCall("browser.navigate", { url }, `Navigate to the supplier page ${url}.`);
    if (completed === 2) return toolCall("browser.type", { selector: "searchbox", text: query }, `Enter the product query “${query}”.`);
    if (completed === 3) return toolCall("browser.read", { query, mode: "product_results" }, "Inspect the product results without opening a transaction.");
    const output = run.observations.at(-1)?.output ?? {};
    return {
      type: "complete",
      summary: "Product research cycle completed.",
      result: {
        status: "completed",
        summary: output.summary ?? "Product research completed",
        query,
        supplier_url: url,
        products: Array.isArray(output.products) ? output.products : [],
        external_request_performed: output.external_request_performed === true,
        driver: output.driver ?? "unknown",
        provenance: output.provenance ?? (output.external_request_performed === true ? "REAL" : "MOCK"),
        limitations: output.external_request_performed === true
          ? ["A live isolated browser inspected the public page.", "No cart, purchase, payment, login or external message was attempted."]
          : ["The reference driver does not contact the supplier.", "No cart, purchase, payment, login or external message was attempted."],
      },
    };
  }
}

function toolCall(tool, input, summary) {
  return { type: "tool_call", tool, input, summary };
}

export function parseProductResearchGoal(goal) {
  const text = String(goal ?? "").trim();
  if (!text) throw new AgentRuntimeError("invalid_agent_goal", "Agent goal must be a non-empty string");
  const explicitUrl = text.match(/https:\/\/[^\s]+/i)?.[0]?.replace(/[),.;]+$/, "");
  const url = explicitUrl ?? (/\bkemik\b/i.test(text) ? "https://www.kemik.gt/" : "https://example.com/");
  const inferredProduct = /\bdell\b/i.test(text) && /\b(computer|computadora|laptop|portátil|portatil)\b/i.test(text)
    ? "computadora Dell"
    : null;
  const query = inferredProduct ?? (text
    .replace(/https:\/\/[^\s]+/gi, " ")
    .replace(/\b(busca|buscar|investiga|investigar|revisa|revisar|encuentra|encontrar|resume|resumir|summarize|producto|proveedor|supplier|search|find|research|candidate|candidates|candidato|candidatos|available|disponible|disponibles|purchase|purchasing|comprar|compra)\b/gi, " ")
    .replace(/\b(en|con|de|del|la|el|un|una|para|por|sin|los|las|and|the|a|an|without|on|at|from)\b/gi, " ")
    .replace(/\bkemik\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200) || "computadora Dell");
  return { url, query };
}
