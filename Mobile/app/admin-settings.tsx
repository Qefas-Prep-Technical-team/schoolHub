// Admin settings as a stack screen, so it opens on top of the current screen (e.g. the
// admin profile) and "back" returns there. Pushing the hidden "(admin-tabs)/settings"
// tab from a root-stack screen instead pops back into the tabs and lands on Home.
export { default } from './(admin-tabs)/settings';
