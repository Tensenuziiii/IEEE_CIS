"use client";
import * as React from "react";
import { useSceneStore } from "@/store/useSceneStore";

/** Tells the swarm which word to spell on the "not found" page. */
export function LostWord() {
  React.useEffect(() => {
    const { word, setWord } = useSceneStore.getState();
    setWord("404");
    return () => setWord(word);
  }, []);
  return null;
}
