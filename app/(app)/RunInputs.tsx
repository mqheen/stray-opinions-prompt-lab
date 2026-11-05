'use client';

import { createContext, useContext, useState } from 'react';
import { NEIGHBORHOODS } from '@/app/lib/nyc';

export type RunInputsValue = {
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
    return (
        <Ctx.Provider value={{ neighborhood, setNeighborhood, vibe, setVibe, imageUrl, setImageUrl }}>{children}</Ctx.Provider>
    );
}

export function useRunInputs() {
    const v = useContext(Ctx);
    if (!v) throw new Error('useRunInputs must be used inside RunInputsProvider');
    return v;
}
