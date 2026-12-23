<script lang="ts" module>
  const paths = {
    dashboard:
      'M5 3.5h3.5a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-1.5-2v-4a2 2 0 0 1 1.5-2ZM15.5 3.5H19a2 2 0 0 1 1.5 2v1a2 2 0 0 1-1.5 2h-3.5a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2ZM5 14.5h3.5a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H5a2 2 0 0 1-1.5-2v-2a2 2 0 0 1 1.5-2ZM15.5 11.5H19a2 2 0 0 1 1.5 2v5a2 2 0 0 1-1.5 2h-3.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z',
    calendar:
      'M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM3.5 10h17M8 3v4M16 3v4',
    closures: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM6 6l12 12',
    saved:
      'M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.6a4.5 4.5 0 0 1-.8 9.9M12 11.5v8M9 16.8l3 3 3-3',
    team: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM2.8 20a6.2 6.2 0 0 1 12.4 0M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.5 14.3a6.2 6.2 0 0 1 3.7 5.7',
    settings:
      'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM9 14.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z',
    signOut: 'M10 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h3M20 12H9M16 8l4 4-4 4'
  };

  export type NavIconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name }: { name: NavIconName } = $props();
</script>

<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  width="22"
  height="22"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d={paths[name]} />
</svg>
