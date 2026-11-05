'use client';

import { createContext, useContext, useState } from 'react';
import { NEIGHBORHOODS } from '@/app/lib/nyc';

export type StepState = { name: string; status: 'pending' | 'running' | 'done' | 'failed' | 'skipped'; text?: string | null; latencyMs?: number; promptTokens?: number | null; completionTokens?: number | null; error?: string | null };

export type RunInputsValue = {
    // The current run's per-step state, shared so the step rail can show progress.
    steps: StepState[]; setSteps: React.Dispatch<React.SetStateAction<StepState[]>>;
    neighborhood: string; setNeighborhood: (v: string) => void;
    vibe: string; setVibe: (v: string) => void;
    imageUrl: string; setImageUrl: (v: string) => void;
};

const Ctx = createContext<RunInputsValue | null>(null);

// Holds the run inputs so the run panel and each step's "Test this step" share them.
export function RunInputsProvider({ children }: { children: React.ReactNode }) {
    const [neighborhood, setNeighborhood] = useState<string>(NEIGHBORHOODS[0]);
    const [vibe, setVibe] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [steps, setSteps] = useState<StepState[]>([]);
    return (
        <Ctx.Provider value={{ steps, setSteps, neighborhood, setNeighborhood, vibe, setVibe, imageUrl, setImageUrl }}>{children}</Ctx.Provider>
    );
}

export function useRunInputs() {
    const v = useContext(Ctx);
    if (!v) throw new Error('useRunInputs must be used inside RunInputsProvider');
    return v;
}
