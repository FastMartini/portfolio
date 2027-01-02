"use client";
import { useContext, useEffect, useRef } from "react";
import { ViewContext } from "../../climb/ViewToggle";
import { DesignScene } from "./DesignScene";
import { variants } from "./scene";
import { mountDesignStage } from "./stage";

/** A record rises into a mountain, which settles onto a laptop's screen. The page's scroll plays it. */
export function DesignStage() {
  const host = useRef<HTMLDivElement>(null), listMode = useContext(ViewContext)?.listMode ?? true;
  useEffect(() => {
    if (!listMode || !host.current || typeof ResizeObserver !== "function" || typeof IntersectionObserver !== "function") return;
    try { return mountDesignStage(host.current); } catch { /* Keep the server-rendered picture. */ }
  }, [listMode]);
  return <div className="design-track" aria-hidden="true"><div ref={host} className="design-stage"><DesignScene variant={variants.wide} /><DesignScene variant={variants.narrow} /></div></div>;
}
