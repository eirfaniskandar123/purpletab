import { ArrowRight } from "lucide-react";
import { Cell } from "@/components/home/Cell";
import { Hairline, type HairlineName } from "@/components/home/Hairline";
import { CATEGORIES, getTool, toolHref, toolsIn, type Category } from "@/tools/registry";

const ART: Partial<Record<Category, HairlineName>> = { optimize: "compress", convert: "convert", edit: "edit", create: "create" };

/** The four groups of image tools, each with a few tool names. The cell opens that group on the tools page. */
export function ToolGroupCells() {
  return (
    <div className="cells">
      {CATEGORIES.filter((c) => ART[c.id]).map((c) => {
        const tools = toolsIn(c.id);
        return (
          <Cell key={c.id} href={`/tools#${c.id}`} name={c.label} text={`${tools.length} tools`}>
            <div className="names">
              <span style={{ display: "inline-grid", marginBottom: 6 }}>
                <Hairline name={ART[c.id]!} size={26} />
              </span>
              {tools.slice(0, 4).map((t) => (
                <span key={t.slug}>
                  <ArrowRight className="i" aria-hidden="true" />
                  {t.name}
                </span>
              ))}
            </div>
          </Cell>
        );
      })}
      <PopularCell slug="compress-image" text="Smaller files, same look">
        <div className="pv">
          <div className="split mono"><span>4.2 MB</span><span style={{ color: "var(--h-ok)" }}>380 KB</span></div>
          <div className="prog"><i style={{ width: "9%" }} /></div>
          <div className="mi">Target size: 200 KB</div>
        </div>
      </PopularCell>
      <PopularCell slug="heic-to-jpg" text="Open iPhone photos anywhere">
        <div className="pv">
          <div className="mono">IMG_4021.HEIC</div>
          <div className="row"><span className="bd">JPG</span><span className="mono">1.8 MB</span></div>
          <div className="prog"><i /></div>
        </div>
      </PopularCell>
      <PopularCell slug="remove-background" text="Cut out a person or product">
        <div className="chk" aria-hidden="true"><b /></div>
      </PopularCell>
      <PopularCell slug="remove-metadata" text="Take out location and camera data">
        <div className="pv">
          <div className="split mono"><span>GPS</span><span className="bd bad">Removed</span></div>
          <div className="split mono"><span>Camera</span><span className="bd bad">Removed</span></div>
        </div>
      </PopularCell>
    </div>
  );
}

function PopularCell({ slug, text, children }: { slug: string; text: string; children: React.ReactNode }) {
  const t = getTool(slug);
  if (!t) return null;
  return (
    <Cell href={toolHref(t)} name={t.name} text={text}>
      {children}
    </Cell>
  );
}

const sm = { height: 26 };

/** Eight of the components, each drawn small. They link to that component's page. */
export function KitCells() {
  return (
    <div className="cells">
      <Cell href="/components/button" name="Button" text="Looks, sizes and icons">
        <div className="pv">
          <div className="row"><span className="mb">Save</span><span className="mb s">Soft</span><span className="mb o">Cancel</span></div>
          <div className="row"><span className="mb g">Ghost</span><span className="mb s">Link</span></div>
        </div>
      </Cell>
      <Cell href="/components/input" name="Forms" text="Inputs, selects, switches">
        <div className="pv">
          <div className="mi f">aisyah@example.com</div>
          <div className="split"><span style={{ fontSize: 12, color: "var(--h-muted)" }}>Send receipt</span><span className="tg" /></div>
        </div>
      </Cell>
      <Cell href="/components/data-table" name="Data table" text="Search, sort, bulk actions">
        <div className="pv">
          <table className="tbl"><tbody>
            <tr><td>#1042</td><td><span className="bd ok">Paid</span></td></tr>
            <tr><td>#1041</td><td><span className="bd warn">Pending</span></td></tr>
          </tbody></table>
        </div>
      </Cell>
      <Cell href="/components/line-chart" name="Charts" text="Line, column and bar">
        <div className="pv" style={{ paddingBottom: 0 }}>
          <div className="bars" style={{ height: 74 }} aria-hidden="true">
            {[[40, 50], [70, 65], [55, 60], [90, 100], [62, 70], [80, 85]].map(([h, o], n) => (
              <i key={n} style={{ ["--h" as string]: `${h}%`, ["--n" as string]: n, ["--o" as string]: `${o}%` }} />
            ))}
          </div>
        </div>
      </Cell>
      <Cell href="/components/select-menu" name="Select menu" text="Search and groups">
        <div className="pv">
          <div className="mi split">Pick a colour <ArrowRight className="i" aria-hidden="true" style={{ transform: "rotate(90deg)" }} /></div>
          <div className="mi f" style={sm}>Find…</div>
        </div>
      </Cell>
      <Cell href="/components/colour-field" name="Colour field" text="Swatch and hex code">
        <div className="pv">
          <div className="mi" style={{ gap: 8 }}><i style={{ width: 16, height: 16, borderRadius: 5, background: "var(--p)" }} />#7c3aed</div>
        </div>
      </Cell>
      <Cell href="/components/alert" name="Alerts" text="Info, success, danger">
        <div className="pv"><div className="alert">Payment received.</div></div>
      </Cell>
      <Cell href="/components/pagination" name="Pagination" text="Pages and rows per page">
        <div className="pv">
          <div className="row" style={{ gap: 5 }}><span className="mb o sm">1</span><span className="mb sm">2</span><span className="mb o sm">3</span><span className="mb g sm">…</span></div>
        </div>
      </Cell>
    </div>
  );
}

/** How the kit fits into a project. All four open the install page. */
export function StackCells() {
  return (
    <div className="cells">
      <Cell href="/components/install" name="Bootstrap 5" text="Loads after Bootstrap">
        <div className="code"><em>&lt;link</em> rel=&quot;stylesheet&quot;{"\n"}  href=&quot;css/ui.css&quot;<em>&gt;</em>{"\n"}<u>{"/* one line */"}</u></div>
      </Cell>
      <Cell href="/components/install" name="Laravel Blade" text="Components for your views">
        <div className="code"><em>&lt;x-pt.button</em>{"\n"}  color=&quot;primary&quot;<em>&gt;</em>{"\n"}  Save order{"\n"}<em>&lt;/x-pt.button&gt;</em></div>
      </Cell>
      <Cell href="/components/install" name="Plain HTML" text="No framework needed">
        <div className="code"><em>&lt;button</em> class=&quot;ui-btn&quot;<em>&gt;</em>{"\n"}  Save order{"\n"}<em>&lt;/button&gt;</em></div>
      </Cell>
      <Cell href="/components/install" name="ui.js" text="One small script">
        <div className="code"><em>&lt;script</em> src=&quot;js/ui.js&quot;{"\n"}  defer<em>&gt;&lt;/script&gt;</em>{"\n"}<u>{"/* menus, charts,\n   data tables */"}</u></div>
      </Cell>
    </div>
  );
}

function Stat({ n, suffix = "", name, text }: { n: number; suffix?: string; name: string; text: string }) {
  return (
    <Cell name={name} text={text} minHeight={190}>
      <span className="big" style={{ marginRight: "auto", marginBottom: 22 }}>
        <span data-n={n} data-suf={suffix}>{n.toLocaleString("en")}{suffix}</span>
      </span>
    </Cell>
  );
}

/** Four plain facts, with the numbers counting up. */
export function PrivacyCells() {
  return (
    <div className="cells">
      <Stat n={0} name="Files uploaded" text="Every tool runs on your device." />
      <Stat n={50} name="Images at once" text="Big batches finish in seconds." />
      <Stat n={0} name="Accounts needed" text="No sign-up and no watermark." />
      <Stat n={0} name="Watermarks added" text="Your result is just your image." />
    </div>
  );
}
