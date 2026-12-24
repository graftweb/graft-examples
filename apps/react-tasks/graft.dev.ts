// What the simulated host at /__graft/dev (npm run dev) offers this app.
export default {
  methods: { "tasks.owner": () => "you" },
  context: { params: { list: "Today" } },
};
