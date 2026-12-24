module.exports = class {
  skipped = [];

  onTestEnd({ title }, { status }) {
    if (status === "skipped") {
      this.skipped.push(title);
    }
  }

  onEnd({ status }) {
    if (status === "passed" && this.skipped.length > 0) {
      console.log(`Skipped although the cache server is there: ${this.skipped.join(", ")}`);
      return { status: "failed" };
    }
  }
};
