"use client";
// Ask, Rules and Learn on a Game's page, by how far its Rulebook has come.
import { motion } from "motion/react";
import type { Game } from "@/shared/library";
import { AskSection } from "../chat/ask-section";
import { NoRulebook } from "../library/no-rulebook";
import { CitedTonight } from "./cited-tonight";
import { Contents } from "./contents";
import { useDocuments } from "./documents";
import { Reading } from "./reading";
import { RuleSearch } from "./search";

/** The Tutorial (#113) takes this place. */
const notYet = { title: "No Tutorial yet", body: "Writing one isn't ready yet. Browse the Rules for now." };

export function RulebookSection({ section, game }: { section: "ask" | "rules" | "learn"; game: Game }) {
  const documents = useDocuments(game.id);
  if (!documents) return null;
  if (documents.length === 0) return <NoRulebook section={section} name={game.name} gameId={game.id} />;

  const ready = documents.filter((document) => document.state === "ready");
  const others = documents.filter((document) => document.state !== "ready");
  return (
    <motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {others.length > 0 && (
        <div className="mx-auto max-w-xl space-y-2">
          {others.map((document) => (
            <Reading key={document.id} document={document} />
          ))}
        </div>
      )}
      {ready.length > 0 &&
        (section === "rules" ? (
          <RuleSearch gameId={game.id} ready={ready.map((document) => document.id).join()}>
            <CitedTonight gameId={game.id} />
            <Contents gameId={game.id} ready={ready.map((document) => document.id).join()} />
          </RuleSearch>
        ) : section === "ask" ? (
          <AskSection game={game} />
        ) : (
          <div className="mx-auto max-w-md text-center">
            <h2 className="font-sc text-[27px] font-bold leading-tight tracking-wide">{notYet.title}</h2>
            <p className="mt-2 font-serif text-[18px] leading-snug text-muted">{notYet.body}</p>
          </div>
        ))}
    </motion.div>
  );
}
