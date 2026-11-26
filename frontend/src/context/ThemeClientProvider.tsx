'use client';

import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import { getMuiTheme } from '@/lib/theme';
import { useMemo, useEffect, useState } from 'react';

export function ThemeClientProvider({ children }: { children: React.ReactNode }) {
    return (
        <NextThemesProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            enableColorScheme={false}
            storageKey="qefas-theme"
        >
            <MuiWrapper>{children}</MuiWrapper>
        </NextThemesProvider>
    );
}

function MuiWrapper({ children }: { children: React.ReactNode }) {
    const { resolvedTheme } = useTheme(); // 'light' | 'dark' | undefined
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    const muiTheme = useMemo(
        () => getMuiTheme(mounted && resolvedTheme === 'dark' ? 'light' : 'dark'),
        [mounted, resolvedTheme]
    );

    return <MuiThemeProvider theme={muiTheme}>{children}</MuiThemeProvider>;
}
