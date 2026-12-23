export class EntriesHelper {
  entries: number[];
  today: number;
  // exact deadline moments (ms), sorted; empty when the API does not send them
  deadlines: number[];
  now: number;

  constructor(entries: string[], deadlines: string[] = []) {
    this.entries = entries.map((child) => new Date(child).setUTCHours(0, 0, 0, 0)).sort((a, b) => a - b);
    this.today = new Date().setUTCHours(0, 0, 0, 0);
    this.now = Date.now();
    // exact moments only make sense for real deadlines (a leading 0 means "no deadline")
    this.deadlines = this.entries[0] === 0 ? [] : deadlines.map((child) => new Date(child).getTime()).filter((child) => !Number.isNaN(child)).sort((a, b) => a - b);
  }

  private exact = () => this.deadlines.length > 0;

  isExpired = () => {
    if (!this.entries.length) {
      return false;
    }

    if (this.entries[0] === 0) {
      return false;
    }

    if (this.exact()) {
      return this.deadlines[this.deadlines.length - 1] <= this.now;
    }

    return this.entries[this.entries.length - 1] < this.today;
  };

  // 1-based number of the running term, 0 when none is open
  currentEntryIndex = () => (this.exact() ? this.deadlines.findIndex((child) => child > this.now) : this.entries.findIndex((child) => child >= this.today)) + 1;

  currentEntry = () => {
    if (!this.exact()) {
      return this.entries.find((child) => child >= this.today);
    }

    const index = this.deadlines.findIndex((child) => child > this.now);
    if (index < 0) {
      return undefined;
    }
    return this.entries[index] ?? new Date(this.deadlines[index]).setUTCHours(0, 0, 0, 0);
  };
}
