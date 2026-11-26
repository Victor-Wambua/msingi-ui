export interface DateMessages {
  day: string;
  month: string;
  year: string;
  empty: string;
  chooseDate: string;
  changeDate: string;
  previousMonth: string;
  nextMonth: string;
  required: string;
  incomplete: string;
  nonexistent: string;
  before: string;
  after: string;
}

const EN: DateMessages = {
  day: 'Day',
  month: 'Month',
  year: 'Year',
  empty: 'Empty',
  chooseDate: 'Choose date',
  changeDate: 'Change date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  required: 'Enter a date.',
  incomplete: 'Enter a complete date.',
  nonexistent: 'That date does not exist.',
  before: 'Choose a date on or after {date}.',
  after: 'Choose a date on or before {date}.',
};

/** English defaults; field names come from Intl.DisplayNames when the browser can translate them. */
export function defaultMessages(locale: string): DateMessages {
  const out = { ...EN };
  if (!/^en\b/i.test(locale)) {
    try {
      const dn = new Intl.DisplayNames(locale, { type: 'dateTimeField' });
      out.day = dn.of('day') ?? out.day;
      out.month = dn.of('month') ?? out.month;
      out.year = dn.of('year') ?? out.year;
    } catch {
      /* keep English */
    }
  }
  return out;
}
