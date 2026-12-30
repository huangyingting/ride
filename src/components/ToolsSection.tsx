import { TOOL_CATEGORIES, TOOLS } from "@/data/site-data";

export function ToolsSection() {
  return (
    <section className="sec" id="tools">
      <h2>Tools for your own game</h2>
      <p className="sub">
        All free on GitHub. The ones marked in orange are inside Down the Wall.
        Star counts from 30 December 2026.
      </p>
      <div className="draw">
        {TOOL_CATEGORIES.map(([key, label]) => {
          const items = TOOLS.filter((t) => t.category === key).sort(
            (a, b) =>
              Number(Boolean(b.usedHere)) - Number(Boolean(a.usedHere)) ||
              b.stars - a.stars
          );
          return (
            <section className="dr" key={key}>
              <h3>{label}</h3>
              {items.map((tool) => (
                <a
                  key={tool.repo}
                  href={`https://github.com/${tool.repo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <b>{tool.title}</b>{" "}
                  {tool.usedHere ? <em>used here</em> : null}
                  <br />
                  {tool.summary}.{" "}
                  {tool.stars >= 1000
                    ? `${Math.round(tool.stars / 1000)}k`
                    : tool.stars}{" "}
                  stars
                </a>
              ))}
            </section>
          );
        })}
      </div>
    </section>
  );
}
