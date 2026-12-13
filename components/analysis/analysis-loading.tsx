"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const DOT_MS = 500;
const STEP_MS = 900;
const FINISH_PAUSE_MS = 500;

export type AnalysisLoadingProps = {
  title: string;
  cardTitle: string;
  steps: readonly string[];
  nextHref?: string;
  errorMessage?: string | null;
};

export function AnalysisLoading({ title, cardTitle, steps, nextHref, errorMessage }: AnalysisLoadingProps) {
  const router = useRouter();
  const destinationRef = useRef(nextHref);
  const errorRef = useRef(errorMessage);
  destinationRef.current = nextHref;
  errorRef.current = errorMessage;
  const [activeDot, setActiveDot] = useState(1);
  const [completed, setCompleted] = useState(0);
  const [error, setError] = useState<string | null>(errorMessage ?? null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    const timer = window.setInterval(() => {
      setActiveDot((current) => (current + 1) % 3);
    }, DOT_MS);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setError(errorMessage ?? null);
  }, [errorMessage]);

  useEffect(() => {
    let active = true;
    let completedCount = 0;
    const total = steps.length;

    setCompleted(0);

    const timer = window.setInterval(() => {
      if (!active || errorRef.current) return;

      const limit = destinationRef.current ? total : Math.max(total - 1, 0);
      if (completedCount < limit) {
        completedCount += 1;
        setCompleted(completedCount);
      }
    }, STEP_MS);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [steps]);

  useEffect(() => {
    if (!nextHref || completed < steps.length) return;

    const timer = window.setTimeout(() => {
      router.push(nextHref);
    }, FINISH_PAUSE_MS);

    return () => window.clearTimeout(timer);
  }, [completed, nextHref, router, steps.length]);

  return (
    <section className="analysis-loading" aria-busy={completed < steps.length} aria-labelledby="analysis-loading-title">
      <div className="analysis-blobs" aria-hidden="true">
        <div className="analysis-blob analysis-blob-left">
          <img src="/Graphic.svg" alt="" />
        </div>
        <div className="analysis-blob analysis-blob-right">
          <img src="/Graphic2.svg" alt="" />
        </div>
      </div>
      <div className="analysis-loading-body">
        <h1 id="analysis-loading-title" className="analysis-loading-title">
          {title}
        </h1>
        <div className="analysis-dots" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <span key={index} className={index === activeDot ? "analysis-dot is-active" : "analysis-dot"} />
          ))}
        </div>
        <section className="analysis-card" aria-label={cardTitle}>
          <h2 className="analysis-card-title">
            <img src="/icon.svg/lamp-on.svg" alt="" />
            {cardTitle}
          </h2>
          <hr className="analysis-card-divider" />
          <ul className="analysis-steps">
            {steps.map((step, index) => {
              const done = index < completed;
              return (
                <li key={`${index}-${step}`} className="analysis-step">
                  <span className="analysis-step-icon">
                    <img src={done ? "/icon.svg/tick-circle-blue.svg" : "/icon.svg/check-gray.svg"} alt={done ? "완료" : "대기"} />
                  </span>
                  {step}
                </li>
              );
            })}
          </ul>
        </section>
        <p className="analysis-live" aria-live="polite">
          {error ?? (completed > 0 ? `${steps[completed - 1]} 완료` : "분석을 진행하고 있어요.")}
        </p>
        {error ? <p className="analysis-loading-error">{error}</p> : null}
      </div>
    </section>
  );
}