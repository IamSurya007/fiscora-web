'use client';

import { createContext, useContext } from 'react';

export const AiPanelContext = createContext<{ open: boolean; show: () => void }>({ open: false, show: () => {} });

export const useAiPanel = () => useContext(AiPanelContext);
