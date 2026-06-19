document.addEventListener('DOMContentLoaded', () => {
    // State management
    let state = {
        releases: [],
        currentFilter: 'all',
        searchQuery: '',
        lastSynced: 'Never'
    };

    // DOM Elements
    const elements = {
        refreshBtn: document.getElementById('refresh-btn'),
        themeToggle: document.getElementById('theme-toggle'),
        searchInput: document.getElementById('search-input'),
        clearSearch: document.getElementById('clear-search'),
        filterPills: document.querySelectorAll('.filter-pill'),
        skeletonLoader: document.getElementById('skeleton-loader'),
        releasesFeed: document.getElementById('releases-feed'),
        emptyState: document.getElementById('empty-state'),
        resetFiltersBtn: document.getElementById('reset-filters-btn'),
        updateCount: document.getElementById('update-count'),
        syncTime: document.getElementById('sync-time'),
        toastContainer: document.getElementById('toast-container')
    };

    // Icon Mapping for Categories
    const categoryMeta = {
        'feature': { icon: 'sparkles', badgeClass: 'badge-feature' },
        'announcement': { icon: 'megaphone', badgeClass: 'badge-announcement' },
        'deprecated': { icon: 'alert-triangle', badgeClass: 'badge-deprecated' },
        'fixed': { icon: 'check-circle', badgeClass: 'badge-fixed' },
        'note': { icon: 'info', badgeClass: 'badge-note' },
        'update': { icon: 'info', badgeClass: 'badge-update' }
    };

    // Initialize application
    init();

    function init() {
        setupTheme();
        bindEvents();
        fetchReleases(false); // Initial load (uses cache)
    }

    // --- Theme System ---
    function setupTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeToggleIcons();
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeToggleIcons();
        showToast(`Theme switched to ${newTheme} mode`, 'success');
    }

    function updateThemeToggleIcons() {
        // Lucide icons are handled automatically by CSS display property
    }

    // --- Toast Notifications ---
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let iconName = 'info';
        if (type === 'success') iconName = 'check-circle';
        if (type === 'error') iconName = 'alert-octagon';
        
        toast.innerHTML = `
            <i data-lucide="${iconName}"></i>
            <span>${message}</span>
        `;
        
        elements.toastContainer.appendChild(toast);
        lucide.createIcons({
            attrs: {
                class: 'toast-icon'
            },
            nameAttr: 'data-lucide'
        });
        
        // Remove from DOM after animation completes (3s total)
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    // --- API Fetching ---
    async function fetchReleases(forceRefresh = false) {
        setLoadingState(true);
        
        try {
            const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.status === 'success') {
                state.releases = data.releases;
                state.lastSynced = data.last_fetched;
                
                elements.syncTime.textContent = `Last synced: ${state.lastSynced}`;
                
                if (forceRefresh) {
                    showToast('Release notes updated successfully!', 'success');
                }
                
                renderFeed();
            } else {
                throw new Error(data.message || 'Unknown error occurred');
            }
        } catch (error) {
            console.error('Fetch error:', error);
            showToast(`Error: ${error.message}. Loaded offline/cached data.`, 'error');
            // If fetch fails but we had data loaded previously, keep it. Otherwise, render empty
            renderFeed();
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            elements.refreshBtn.classList.add('refreshing');
            elements.refreshBtn.disabled = true;
            elements.skeletonLoader.style.display = 'block';
            elements.releasesFeed.style.display = 'none';
            elements.emptyState.style.display = 'none';
            elements.updateCount.textContent = 'Loading...';
        } else {
            elements.refreshBtn.classList.remove('refreshing');
            elements.refreshBtn.disabled = false;
            elements.skeletonLoader.style.display = 'none';
        }
    }

    // --- Rendering Logic ---
    function renderFeed() {
        const filtered = getFilteredAndSearchedData();
        
        // Update count tag
        const totalItems = filtered.reduce((acc, dateBlock) => acc + dateBlock.items.length, 0);
        elements.updateCount.textContent = `${totalItems} update${totalItems !== 1 ? 's' : ''}`;

        if (totalItems === 0) {
            elements.releasesFeed.style.display = 'none';
            elements.emptyState.style.display = 'flex';
            return;
        }

        elements.emptyState.style.display = 'none';
        elements.releasesFeed.style.display = 'flex';
        elements.releasesFeed.innerHTML = '';

        filtered.forEach(dateBlock => {
            const dateBlockEl = document.createElement('div');
            dateBlockEl.className = 'date-block fade-in-entry';
            
            // Format date for display and anchor
            const dateStr = dateBlock.date;
            const dateAnchor = dateStr.replace(/[^a-zA-Z0-9]/g, '_');

            // Render Date Sidebar
            let sidebarHTML = `
                <div class="date-sidebar">
                    <div class="date-sticky-box">
                        <h2 class="date-title" id="${dateAnchor}">${dateStr}</h2>
                        <a href="#${dateAnchor}" class="date-badge">
                            <i data-lucide="link"></i> Direct Link
                        </a>
                    </div>
                </div>
            `;

            // Render Notes List
            let notesListHTML = '<div class="date-notes-list">';
            
            dateBlock.items.forEach((item, index) => {
                const typeLower = item.type.toLowerCase();
                const meta = categoryMeta[typeLower] || categoryMeta['update'];
                
                // Truncate plain text for custom data attributes/accessibility
                const escapedText = item.plain_text.replace(/"/g, '&quot;');
                const noteId = `${dateAnchor}_note_${index}`;

                notesListHTML += `
                    <article class="update-card" id="${noteId}">
                        <div class="card-header-row">
                            <span class="badge ${meta.badgeClass}">
                                <i data-lucide="${meta.icon}"></i>
                                ${item.type}
                            </span>
                            <div class="card-actions">
                                <button class="btn-tweet-action" onclick="window.tweetNote('${dateStr}', '${item.type}', '${escapedText}', '${dateBlock.link}')" title="Tweet about this update">
                                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                    </svg>
                                    <span>Tweet</span>
                                </button>
                                <button class="btn-action-icon" onclick="window.copyNoteText('${escapedText}')" title="Copy text summary">
                                    <i data-lucide="copy"></i>
                                </button>
                                <button class="btn-action-icon" onclick="window.copyNoteLink('${dateBlock.link || window.location.origin + '#' + noteId}')" title="Copy update link">
                                    <i data-lucide="link-2"></i>
                                </button>
                            </div>
                        </div>
                        <div class="update-body-content">
                            ${item.content}
                        </div>
                    </article>
                `;
            });
            
            notesListHTML += '</div>';
            
            dateBlockEl.innerHTML = sidebarHTML + notesListHTML;
            elements.releasesFeed.appendChild(dateBlockEl);
        });

        // Initialize lucide icons for dynamic elements
        lucide.createIcons();
    }

    // --- Helper to filter & search releases ---
    function getFilteredAndSearchedData() {
        return state.releases
            .map(dateBlock => {
                // Filter individual items inside the day
                const filteredItems = dateBlock.items.filter(item => {
                    const matchesFilter = state.currentFilter === 'all' || item.type.toLowerCase() === state.currentFilter;
                    const matchesSearch = !state.searchQuery || 
                                          item.plain_text.toLowerCase().includes(state.searchQuery) ||
                                          item.type.toLowerCase().includes(state.searchQuery) ||
                                          dateBlock.date.toLowerCase().includes(state.searchQuery);
                    return matchesFilter && matchesSearch;
                });

                return {
                    ...dateBlock,
                    items: filteredItems
                };
            })
            // Only keep dates that have at least one matching item
            .filter(dateBlock => dateBlock.items.length > 0);
    }

    // --- Event Handling ---
    function bindEvents() {
        // Refresh Button
        elements.refreshBtn.addEventListener('click', () => {
            fetchReleases(true);
        });

        // Theme Toggle
        elements.themeToggle.addEventListener('click', () => {
            toggleTheme();
        });

        // Search Input
        elements.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value.trim().toLowerCase();
            
            // Toggle clear search button
            if (state.searchQuery) {
                elements.clearSearch.style.display = 'block';
            } else {
                elements.clearSearch.style.display = 'none';
            }
            
            renderFeed();
        });

        // Clear Search Button
        elements.clearSearch.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.clearSearch.style.display = 'none';
            renderFeed();
            elements.searchInput.focus();
        });

        // Filter Pills
        elements.filterPills.forEach(pill => {
            pill.addEventListener('click', () => {
                elements.filterPills.forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                
                state.currentFilter = pill.getAttribute('data-filter');
                renderFeed();
            });
        });

        // Reset Filters Button (in empty state)
        elements.resetFiltersBtn.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.clearSearch.style.display = 'none';
            
            elements.filterPills.forEach(p => p.classList.remove('active'));
            elements.filterPills[0].classList.add('active'); // "All Updates"
            state.currentFilter = 'all';
            
            renderFeed();
        });
    }

    // --- Global actions exposed on window for inline button clicks ---
    window.tweetNote = function(date, type, text, link) {
        // Construct the tweet text beautifully.
        // X/Twitter limit is 280 characters.
        // We will build: "BigQuery Release ({date}) | {type}: {text_summary} {link} #BigQuery #GoogleCloud"
        const prefix = `BigQuery Release (${date}) | ${type}: "`;
        const suffix = `" ${link} #BigQuery #GoogleCloud`;
        
        const reservedLen = prefix.length + suffix.length;
        const availableLen = 280 - reservedLen;
        
        let bodyText = text;
        if (bodyText.length > availableLen) {
            bodyText = bodyText.substring(0, availableLen - 3) + '...';
        }
        
        const fullTweetText = `${prefix}${bodyText}${suffix}`;
        const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(fullTweetText)}`;
        
        window.open(tweetUrl, '_blank', 'width=550,height=420');
        showToast('Opening X/Twitter compose window...', 'success');
    };

    window.copyNoteText = function(text) {
        navigator.clipboard.writeText(text)
            .then(() => {
                showToast('Copied summary text to clipboard!', 'success');
            })
            .catch(err => {
                console.error('Failed to copy text: ', err);
                showToast('Failed to copy text. Please try manually.', 'error');
            });
    };

    window.copyNoteLink = function(link) {
        navigator.clipboard.writeText(link)
            .then(() => {
                showToast('Copied release link to clipboard!', 'success');
            })
            .catch(err => {
                console.error('Failed to copy link: ', err);
                showToast('Failed to copy link. Please try manually.', 'error');
            });
    };
});
