"use client";

import { useCallback, useRef, useState } from "react";
import { FilesSection } from "./FilesSection";
import { FooterSection } from "./FooterSection";
import { GuideSection } from "./GuideSection";
import { MachineStage, type MachineStageHandle } from "./MachineStage";
import { PromptsSection } from "./PromptsSection";
import { Toast } from "./Toast";
import { ToolsSection } from "./ToolsSection";

export function BrickShowcase() {
  const [promptIndex, setPromptIndex] = useState(0);
  const machineRef = useRef<MachineStageHandle | null>(null);

  const handleOpenPrompt = useCallback((index: number) => {
    setPromptIndex(index);
    document.getElementById("prompts")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const handleWatchPart = useCallback((index: number) => {
    machineRef.current?.selectPart(index);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <>
      <div id="page">
        <MachineStage ref={machineRef} onOpenPrompt={handleOpenPrompt} />
        <PromptsSection
          selectedIndex={promptIndex}
          onSelectIndex={setPromptIndex}
          onWatchPart={handleWatchPart}
        />
        <FilesSection />
        <GuideSection />
        <ToolsSection />
        <FooterSection />
      </div>
      <Toast />
    </>
  );
}
