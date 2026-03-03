// PWA Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('Service Worker Registrado!', reg))
            .catch(err => console.error('Error registrando Service Worker', err));
    });
}

// App Logic
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('add-combatant-form');
    const nameInput = document.getElementById('combatant-name');
    const initInput = document.getElementById('combatant-initiative');
    const listContainer = document.getElementById('initiative-list');
    const clearBtn = document.getElementById('clear-combat-btn');

    // Combat Phase Elements
    const startCombatBtn = document.getElementById('start-combat-btn');
    const nextTurnBtn = document.getElementById('next-turn-btn');
    const endCombatBtn = document.getElementById('end-combat-btn');
    const setupControls = document.getElementById('setup-controls');
    const activeCombatControls = document.getElementById('active-combat-controls');
    const roundNumberEl = document.getElementById('round-number');
    const roundAnnouncement = document.getElementById('round-announcement');
    const overlayRoundNumber = document.getElementById('overlay-round-number');

    // Dynamic Combatant Addition Elements
    const initiativeContainer = document.getElementById('initiative-container');
    const toggleInitiativeBtn = document.getElementById('toggle-initiative-btn');
    const durationContainer = document.getElementById('duration-container');
    const toggleDurationBtn = document.getElementById('toggle-duration-btn');
    const durationInput = document.getElementById('combatant-duration');

    // Theme Toggle Button
    const themeToggleBtn = document.getElementById('theme-toggle-btn');

    // Load from localStorage or start empty
    let combatants = JSON.parse(localStorage.getItem('initracker_combatants')) || [];
    
    // Combat State
    let isCombatActive = false;
    let currentRound = 1;
    let activeTurnIndex = -1;

    // Theme state ('dark' or 'manila')
    let currentTheme = localStorage.getItem('theme') || 'dark';

    // Initialize theme on load
    if (currentTheme === 'manila') {
        document.body.classList.add('theme-manila');
        themeToggleBtn.textContent = '🌙';
        themeToggleBtn.setAttribute('aria-label', 'Modo Oscuro');
        themeToggleBtn.title = 'Modo Oscuro';
    } else {
        themeToggleBtn.textContent = '📝';
        themeToggleBtn.setAttribute('aria-label', 'Tema Cuaderno');
        themeToggleBtn.title = 'Tema Cuaderno';
    }

    const saveAndRender = () => {
        // Sort descending by initiative score
        combatants.sort((a, b) => b.initiative - a.initiative);
        localStorage.setItem('initracker_combatants', JSON.stringify(combatants));
        renderList();
    };

    const renderList = () => {
        listContainer.innerHTML = '';
        
        if (combatants.length === 0) {
            listContainer.innerHTML = `<li style="text-align: center; color: var(--text-secondary); padding: 2rem 0; opacity: 0.5;">No hay combatientes. Añade uno arriba.</li>`;
            return;
        }

        // Determine the display order. During combat, the active player is at the top.
        let displayList = combatants.map((c, i) => ({ ...c, originalIndex: i }));
        
        if (isCombatActive && combatants.length > 0) {
            const before = displayList.slice(0, activeTurnIndex);
            const after = displayList.slice(activeTurnIndex);
            displayList = [...after, ...before];
        }

        displayList.forEach((c, index) => {
            const li = document.createElement('li');
            li.className = 'combatant-item';
            
            // Highlight active turn if combat is ongoing
            // In the rotated displayList, the active turn is always at index 0
            if (isCombatActive && index === 0) {
                li.classList.add('active-turn');
            }

            // Slight delay for staggered animation
            li.style.animationDelay = `${index * 0.05}s`;
            
            // Render duration badge if present
            let durationHtml = '';
            if (c.duration !== undefined && c.duration !== null) {
                const isExpired = c.duration <= 0;
                const durationText = isExpired ? 'Expirado' : `Finaliza en ${c.duration} rnds`;
                const badgeClass = isExpired ? 'combatant-duration-badge expired' : 'combatant-duration-badge';
                durationHtml = `<div class="${badgeClass}">${durationText}</div>`;
            }
            
            li.innerHTML = `
                <div class="combatant-rank">#${c.originalIndex + 1}</div>
                <div class="combatant-info">
                    <span class="combatant-name">${escapeHTML(c.name)}</span>
                    ${durationHtml}
                </div>
                <div class="combatant-score">${c.initiative}</div>
                <button class="delete-btn" data-id="${c.id}" aria-label="Eliminar">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 6L6 18M6 6l12 12"></path>
                    </svg>
                </button>
            `;
            listContainer.appendChild(li);
        });
    };

    // Event Delegation for Delete Buttons
    listContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.delete-btn');
        if (btn) {
            const id = btn.getAttribute('data-id');
            combatants = combatants.filter(c => c.id !== id);
            saveAndRender();
        }
    });

    // Clear Combat
    clearBtn.addEventListener('click', () => {
        if (confirm('¿Seguro que quieres borrar todos los combatientes?')) {
            combatants = [];
            saveAndRender();
        }
    });

    // Combat Control Functions
    const showRoundAnnouncement = (roundVal) => {
        overlayRoundNumber.textContent = roundVal;
        roundAnnouncement.classList.remove('hidden');
        
        // Auto-hide after 1.5 seconds
        setTimeout(() => {
            roundAnnouncement.classList.add('hidden');
        }, 1500);
    };

    const startCombat = () => {
        if (combatants.length === 0) {
            alert('Añade al menos un combatiente para iniciar el combate.');
            return;
        }
        isCombatActive = true;
        currentRound = 1;
        activeTurnIndex = 0;
        
        setupControls.classList.add('hidden');
        activeCombatControls.classList.remove('hidden');
        document.body.classList.add('in-combat');
        
        // Hide initiative input by default during combat
        initiativeContainer.classList.add('hidden');
        initInput.required = false;
        durationContainer.classList.add('hidden');
        toggleInitiativeBtn.classList.remove('hidden');
        
        // Decrement duration if this is the start of the entity's turn
        if (combatants.length > 0) {
            const currentActiveCombatant = combatants[activeTurnIndex];
            if (currentActiveCombatant && currentActiveCombatant.duration !== undefined && currentActiveCombatant.duration !== null && currentActiveCombatant.duration > 0) {
                currentActiveCombatant.duration--;
                localStorage.setItem('initracker_combatants', JSON.stringify(combatants));
            }
        }
        
        showRoundAnnouncement(currentRound);
        updateCombatUI();
    };

    const nextTurn = () => {
        activeTurnIndex++;
        if (activeTurnIndex >= combatants.length) {
            activeTurnIndex = 0;
            currentRound++;
            showRoundAnnouncement(currentRound);
        }

        // Decrement duration if this is the start of the entity's turn
        if (isCombatActive && combatants.length > 0) {
            const currentActiveCombatant = combatants[activeTurnIndex];
            if (currentActiveCombatant && currentActiveCombatant.duration !== undefined && currentActiveCombatant.duration !== null && currentActiveCombatant.duration > 0) {
                currentActiveCombatant.duration--;
                localStorage.setItem('initracker_combatants', JSON.stringify(combatants));
            }
        }

        updateCombatUI();
    };

    const endCombat = () => {
        if (confirm('¿Seguro que quieres finalizar el combate actual?')) {
            isCombatActive = false;
            currentRound = 1;
            activeTurnIndex = -1;
            
            setupControls.classList.remove('hidden');
            activeCombatControls.classList.add('hidden');
            document.body.classList.remove('in-combat');
            
            // Restore initiative input for setup
            initiativeContainer.classList.remove('hidden');
            initInput.required = true;
            toggleInitiativeBtn.classList.add('hidden');
            
            renderList();
        }
    };

    const updateCombatUI = () => {
        roundNumberEl.textContent = currentRound;
        renderList();
    };

    // Combat Listeners
    startCombatBtn.addEventListener('click', startCombat);
    nextTurnBtn.addEventListener('click', nextTurn);
    endCombatBtn.addEventListener('click', endCombat);

    toggleInitiativeBtn.addEventListener('click', () => {
        initiativeContainer.classList.toggle('hidden');
        if (!initiativeContainer.classList.contains('hidden')) {
            initInput.focus();
        } else {
            initInput.value = '';
        }
    });

    toggleDurationBtn.addEventListener('click', () => {
        durationContainer.classList.toggle('hidden');
        if (!durationContainer.classList.contains('hidden')) {
            durationInput.focus();
        } else {
            durationInput.value = '';
        }
    });

    // Form Submission
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const name = nameInput.value.trim();
        let initValue = initInput.value.trim();
        let durValue = durationInput.value.trim();
        
        // If combat is active and init is empty, default to active combatant's initiative or 0
        let init = initValue !== '' ? parseInt(initValue, 10) : null;
        let duration = durValue !== '' ? parseInt(durValue, 10) : null;

        if (name && (init !== null || isCombatActive)) {
            // If mid-combat and no initiative is parsed, match the active combatant's initiative to maintain logical grouping
            if (init === null && isCombatActive && combatants.length > 0) {
                init = combatants[activeTurnIndex].initiative;
            } else if (init === null) {
                init = 0; // Fallback
            }

            const newCombatant = {
                id: Date.now().toString() + Math.random().toString(16).slice(2),
                name: name,
                initiative: init,
                duration: duration
            };
            
            if (isCombatActive && combatants.length > 0) {
                if (initValue !== '') {
                    // Remember the ID of the current active turn
                    const currentActiveId = combatants[activeTurnIndex].id;
                    
                    combatants.push(newCombatant);
                    combatants.sort((a, b) => b.initiative - a.initiative);
                    
                    // Restore activeTurnIndex based on the ID
                    activeTurnIndex = combatants.findIndex(c => c.id === currentActiveId);
                } else {
                    // Insert immediately after the current active turn
                    combatants.splice(activeTurnIndex + 1, 0, newCombatant);
                }
                
                localStorage.setItem('initracker_combatants', JSON.stringify(combatants));
                renderList();
            } else {
                combatants.push(newCombatant);
                saveAndRender();
            }
            
            nameInput.value = '';
            initInput.value = '';
            durationInput.value = '';
            nameInput.focus();
            
            // Re-hide initiative input if we are in combat
            if (isCombatActive) {
                initiativeContainer.classList.add('hidden');
                initInput.required = false;
                durationContainer.classList.add('hidden');
            }
        }
    });

    // Theme Toggling
    themeToggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('theme-manila')) {
            document.body.classList.remove('theme-manila');
            currentTheme = 'dark';
            themeToggleBtn.textContent = '📝';
            themeToggleBtn.setAttribute('aria-label', 'Tema Cuaderno');
            themeToggleBtn.title = 'Tema Cuaderno';
        } else {
            document.body.classList.add('theme-manila');
            currentTheme = 'manila';
            themeToggleBtn.textContent = '🌙';
            themeToggleBtn.setAttribute('aria-label', 'Modo Oscuro');
            themeToggleBtn.title = 'Modo Oscuro';
        }
        localStorage.setItem('theme', currentTheme);
    });

    // Initial render
    renderList();
});

// Utility to prevent XSS
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
