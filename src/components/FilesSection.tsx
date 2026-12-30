import Link from "next/link";
import {
  DOWNLOAD_FILES,
  LONGEST_FILES,
  SITE_CONFIG,
  SKILL_TOPICS,
} from "@/data/site-data";
import { assetUrl } from "@/lib/paths";
import { DownloadIcon } from "./Icons";

export function FilesSection() {
  const codeFile = DOWNLOAD_FILES[0];
  const skillFile = DOWNLOAD_FILES[1];

  return (
    <section className="sec" id="files">
      <h2>Take the machine home</h2>
      <p className="sub">
        The game and the skill are free to use in your own projects — or jump
        straight into the browser ride.
      </p>
      <div className="pair">
        <article className="cart">
          <div className="lab">
            <div>
              <h3>{codeFile.title}</h3>
              <p>{codeFile.description}</p>
              <div className="n">
                <span>
                  <b>201</b>files
                </span>
                <span>
                  <b>16,538</b>lines
                </span>
              </div>
              <div className="acts">
                <a
                  className="btn o"
                  href={assetUrl(codeFile.url)}
                  download={codeFile.filename}
                >
                  <DownloadIcon />
                  Download the game <small>{codeFile.mb} MB</small>
                </a>
                <Link className="btn q" href={SITE_CONFIG.gameRoute}>
                  Play in browser
                </Link>
              </div>
            </div>
            <ul className="tree" aria-label="The longest files, in lines">
              {LONGEST_FILES.map(([name, lines]) => (
                <li key={name}>
                  {name}
                  <u
                    style={
                      {
                        "--p": `${Math.round((lines / 1438) * 100)}%`,
                      } as React.CSSProperties
                    }
                  />
                  <i>{lines.toLocaleString("en")}</i>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <article className="cart">
          <div className="lab">
            <div>
              <h3>{skillFile.title}</h3>
              <p>{skillFile.description}</p>
              <div className="n">
                <span>
                  <b>10</b>notes
                </span>
                <span>
                  <b>1</b>small game to start
                </span>
              </div>
              <a
                className="btn"
                href={assetUrl(skillFile.url)}
                download={skillFile.filename}
              >
                <DownloadIcon />
                Download the skill{" "}
                <small>{Math.round(skillFile.mb * 1000)} KB</small>
              </a>
            </div>
            <ul className="tree" aria-label="What the skill knows">
              {SKILL_TOPICS.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}
