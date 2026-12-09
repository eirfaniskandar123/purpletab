import { ArrowRight, Check } from "lucide-react";
import { HomeDrop } from "@/components/home/HomeDrop";
import { HomeIcon } from "@/components/home/HomeIcon";
import { Swatches } from "@/components/home/Swatches";
import { stagger } from "@/lib/motion";

const WALL_ICONS = ["house", "user", "bell", "envelope", "gear", "calendar", "shopping-cart", "magnifying-glass", "image", "eye"];

/**
 * Real things from PurpleTab, drawn small: a working drop zone, tools and components.
 * The first card takes files for real. The colour card re-themes the page.
 */
export function Wall() {
  return (
    <div className="wallw" role="region" aria-label="A few of the tools and components">
      <div className="wall">
        <div className="wcol">
          <div className="wc" id="home-drop" style={stagger(0)}>
            <span className="lab">Tool</span>
            <HomeDrop />
          </div>
          <div className="wc" style={stagger(2)}>
            <span className="lab">Buttons</span>
            <div className="row"><span className="mb">Save order</span><span className="mb s">Soft</span><span className="mb o">Cancel</span><span className="mb g">Ghost</span></div>
            <div className="row"><span className="bd">Paid</span><span className="bd ok">Shipped</span><span className="bd warn">Pending</span><span className="bd bad">Failed</span></div>
          </div>
          <div className="wc" style={stagger(4)}>
            <div className="alert"><Check className="i" aria-hidden="true" /><span><b>Payment received</b><br /><small>Your receipt was sent by email.</small></span></div>
          </div>
        </div>

        <div className="wcol">
          <div className="wc" data-compress style={stagger(1)}>
            <span className="lab">Tool · Compress image</span>
            <div className="split" style={{ alignItems: "baseline" }}>
              <span className="big" style={{ fontSize: 22, color: "var(--h-faint)" }}>4.2 MB</span>
              <ArrowRight className="i" aria-hidden="true" style={{ color: "var(--p)" }} />
              <span className="big" data-after style={{ fontSize: 22, color: "var(--h-ok)" }}>380 KB</span>
            </div>
            <div className="prog"><i data-bar style={{ width: "9%" }} /></div>
            <small>91% smaller. Quality 80, same look.</small>
          </div>
          <div className="wc" style={stagger(3)}>
            <span className="lab">Chart</span>
            <h4>Orders this week</h4>
            <div className="bars" aria-hidden="true">
              {[[46, 55], [72, 70], [58, 60], [94, 100], [66, 75]].map(([h, o], n) => (
                <i key={n} style={{ ["--h" as string]: `${h}%`, ["--n" as string]: n, ["--o" as string]: `${o}%` }} />
              ))}
            </div>
          </div>
          <div className="wc" style={stagger(5)}>
            <span className="lab">Tool · HEIC to JPG</span>
            <div className="split"><span className="mono">IMG_4021.HEIC</span><span className="bd ok">Done</span></div>
            <div className="split"><span className="mono">IMG_4022.HEIC</span><span className="bd">Working</span></div>
            <div className="prog"><i style={{ width: "64%" }} /></div>
          </div>
        </div>

        <div className="wcol">
          <div className="wc" style={stagger(2)}>
            <span className="lab">Form</span>
            <h4>Your details</h4>
            <div className="mi f">aisyah@example.com</div>
            <div className="mi">Phone number</div>
            <div className="split"><span style={{ fontSize: 12.5, color: "var(--h-muted)" }}>Send me the receipt</span><span className="tg" /></div>
            <div className="row"><span className="mb">Save</span><span className="mb o">Cancel</span></div>
          </div>
          <div className="wc" style={stagger(4)}>
            <span className="lab">Theme Builder</span>
            <h4>Pick a colour</h4>
            <small>Every component on this page follows it.</small>
            <Swatches />
          </div>
          <div className="wc" style={stagger(6)}>
            <span className="lab">Icons</span>
            <div className="ig" aria-hidden="true">{WALL_ICONS.map((n) => <span key={n}><HomeIcon name={n} /></span>)}</div>
          </div>
        </div>

        <div className="wcol">
          <div className="wc" style={stagger(3)}>
            <span className="lab">Data table</span>
            <table className="tbl">
              <thead><tr><th>Order</th><th>Customer</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>#1042</td><td>Aisyah</td><td><span className="bd ok">Paid</span></td></tr>
                <tr><td>#1041</td><td>Daniel</td><td><span className="bd warn">Pending</span></td></tr>
                <tr><td>#1040</td><td>Mei Ling</td><td><span className="bd">Shipped</span></td></tr>
              </tbody>
            </table>
          </div>
          <div className="wc" style={stagger(5)}>
            <span className="lab">Tool · Remove metadata</span>
            {["GPS location", "Camera model", "Date taken"].map((n) => (
              <div key={n} className="split mono"><span>{n}</span><span className="bd bad">Removed</span></div>
            ))}
          </div>
          <div className="wc" style={stagger(7)}>
            <span className="lab">Components</span>
            <div className="row"><span className="tg" /><span className="tg off" /><span className="bd">New</span></div>
            <div className="mi">Search components…</div>
          </div>
        </div>
      </div>
    </div>
  );
}
