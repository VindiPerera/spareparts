import { useLayoutEffect } from 'react';

/**
 * Shows each ".table" row as a card (class "stacked", see app.css) on phones, and on
 * tablets whenever the table is too wide for the screen. Cards need the column
 * heading on every cell, so the headings are copied onto the cells as "data-label".
 */
export default function useTableLabels(ref) {
    useLayoutEffect(() => {
        const root = ref.current;

        const apply = () => {
            root.querySelectorAll('table.table').forEach((table) => {
                const headings = [...(table.tHead?.rows[0]?.cells ?? [])].map((th) => th.textContent.trim());

                [...table.tBodies].flatMap((body) => [...body.rows]).forEach((row) => {
                    [...row.cells].forEach((cell, i) => {
                        cell.dataset.label = headings[i] ?? '';
                    });
                });

                // Measure as a normal table, then decide.
                table.classList.remove('stacked');
                const box = table.parentElement;
                const style = getComputedStyle(box);
                const room = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                const screen = window.innerWidth;

                if (screen < 768 || (screen < 1280 && table.offsetWidth > room + 1)) {
                    table.classList.add('stacked');
                }
            });
        };

        apply();

        // Attribute changes are not observed, so setting labels and classes cannot loop.
        const observer = new MutationObserver(apply);
        observer.observe(root, { childList: true, subtree: true, characterData: true });
        window.addEventListener('resize', apply);
        // Column widths change once the web font has loaded.
        document.fonts?.ready.then(apply);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', apply);
        };
    }, [ref]);
}
