<script lang="ts">
  import Map from './lib/components/Map.svelte';
  import ControlPanel from './lib/components/ControlPanel.svelte';
  import { theme } from './lib/stores/theme';

  // The color tokens live under :root[data-theme="..."], so the active theme
  // has to be reflected on the document element for the map and controls to
  // pick up their palette. This keeps it in sync on load and on every toggle.
  $effect(() => {
    document.documentElement.setAttribute('data-theme', $theme);
  });
</script>

<main class="map-demo">
  <ControlPanel />
  <Map />
</main>

<style>
  .map-demo {
    position: relative;
    display: flex;
    width: 100%;
    height: 100vh;
    min-height: 620px;
    overflow: hidden;
    background: var(--bg-primary);
  }

  @media (max-width: 860px) {
    .map-demo {
      flex-direction: column;
      height: auto;
      min-height: 900px;
    }

    .map-demo :global(.control-panel) {
      width: 100%;
      height: auto;
      max-height: 560px;
      border-right: 0;
      border-bottom: 1px solid var(--border-primary);
    }

    .map-demo :global(.map-wrapper) {
      min-height: 520px;
      height: 68vh;
    }
  }
</style>
