<script lang="ts">
  import Icon from './Icon.svelte'

  let dark = $state(localStorage.getItem('c-tees-theme') === 'dark')

  $effect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('c-tees-theme', dark ? 'dark' : 'light')
  })
</script>

<button
  class="theme-button"
  onclick={() => (dark = !dark)}
  aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
  title={dark ? 'Light mode' : 'Dark mode'}
>
  <Icon name={dark ? 'sun' : 'moon'} />
</button>
