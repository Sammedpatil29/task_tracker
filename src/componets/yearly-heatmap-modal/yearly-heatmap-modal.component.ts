import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular';

export interface YearlyHeatmapCell {
  date: string;
  formattedDate: string;
  count: number;
  intensity: number; // -1 for outside year spacer, 0..4 for in-year
  isToday: boolean;
  isFuture: boolean;
  isOutsideYear: boolean;
  tooltip: string;
}

export interface YearlyHeatmapMonthLabel {
  label: string;
  weekIndex: number;
}

@Component({
  selector: 'app-yearly-heatmap-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
  templateUrl: './yearly-heatmap-modal.component.html',
  styleUrl: './yearly-heatmap-modal.component.css'
})
export class YearlyHeatmapModalComponent implements OnInit, OnChanges {
  @Input() tasks: any[] = [];
  @Input() completions: any[] = [];
  @Output() closed = new EventEmitter<void>();

  readonly heatmapYears: number[] = [0, 1, 2, 3].map(i => new Date().getFullYear() - i);
  readonly weekdayLabels: string[] = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

  selectedHeatmapYear: number = new Date().getFullYear();
  selectedHeatmapHabitId: string = 'all';

  yearlyHeatmapWeeks: YearlyHeatmapCell[][] = [];
  yearlyHeatmapMonths: YearlyHeatmapMonthLabel[] = [];
  yearlyHeatmapStats = {
    totalCompletions: 0,
    activeDays: 0,
    longestStreak: 0,
    completionRate: 0
  };
  hoveredHeatmapCell: YearlyHeatmapCell | null = null;

  ngOnInit(): void {
    this.buildYearlyHeatmap();
    this.scrollToRelevantEnd('auto');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tasks'] || changes['completions']) {
      this.buildYearlyHeatmap();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.close();
  }

  close(): void {
    this.hoveredHeatmapCell = null;
    this.closed.emit();
  }

  onFilterChange(): void {
    this.hoveredHeatmapCell = null;
    this.buildYearlyHeatmap();
    this.scrollToRelevantEnd('smooth');
  }

  get selectedHabitName(): string {
    if (this.selectedHeatmapHabitId === 'all') return '';
    const found = this.tasks.find((t: any) => String(t.id) === String(this.selectedHeatmapHabitId));
    return found?.name || 'Habit';
  }

  get isSingleHabitFilter(): boolean {
    return this.selectedHeatmapHabitId !== 'all';
  }

  selectCell(cell: YearlyHeatmapCell): void {
    if (cell.isOutsideYear) return;
    this.hoveredHeatmapCell = cell;
  }

  private scrollToRelevantEnd(behavior: ScrollBehavior): void {
    setTimeout(() => {
      const el = document.querySelector('.gh-grid-scroll');
      if (el) {
        const target = Number(this.selectedHeatmapYear) === new Date().getFullYear() ? el.scrollWidth : 0;
        el.scrollTo({ left: target, behavior });
      }
    }, 50);
  }

  private buildYearlyHeatmap(): void {
    const year = Number(this.selectedHeatmapYear);
    const isSingle = this.selectedHeatmapHabitId !== 'all';
    const habitIdNum = isSingle ? Number(this.selectedHeatmapHabitId) : -1;
    const habitName = this.selectedHabitName;

    const todayStr = this.formatDate(new Date());
    const activeTasksCount = this.tasks.filter((t: any) => t.enabled !== false).length;

    const completionsByDate = new Map<string, Set<number>>();
    for (const c of this.completions || []) {
      if (c.completed) {
        if (!completionsByDate.has(c.date)) {
          completionsByDate.set(c.date, new Set<number>());
        }
        completionsByDate.get(c.date)!.add(Number(c.taskId));
      }
    }

    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    const cursor = new Date(year, 0, 1 - jan1.getDay());

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const weeks: YearlyHeatmapCell[][] = [];
    const months: YearlyHeatmapMonthLabel[] = [];

    let totalCompletions = 0;
    let activeDays = 0;
    let elapsedDays = 0;
    let runningStreak = 0;
    let longestStreak = 0;

    let weekIndex = 0;
    while (cursor <= dec31) {
      const week: YearlyHeatmapCell[] = [];
      let monthAddedForWeek = false;

      for (let dow = 0; dow < 7; dow++) {
        const d = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
        const isOutsideYear = d.getFullYear() !== year;
        const dateStr = this.formatDate(d);

        if (isOutsideYear) {
          week.push({
            date: dateStr,
            formattedDate: '',
            count: 0,
            intensity: -1,
            isToday: false,
            isFuture: false,
            isOutsideYear: true,
            tooltip: ''
          });
        } else {
          if (d.getDate() === 1 && !monthAddedForWeek) {
            months.push({ label: monthNames[d.getMonth()], weekIndex });
            monthAddedForWeek = true;
          }

          const isToday = dateStr === todayStr;
          const isFuture = dateStr > todayStr;
          const formattedDate = d.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          });

          const completedSet = completionsByDate.get(dateStr) || new Set<number>();
          let count = 0;
          let intensity = 0;
          let tooltip = '';

          if (isFuture) {
            tooltip = `Upcoming day — ${formattedDate}`;
          } else if (isSingle) {
            const done = completedSet.has(habitIdNum);
            count = done ? 1 : 0;
            intensity = done ? 4 : 0;
            tooltip = done
              ? `Completed "${habitName}" on ${formattedDate}`
              : `No completion for "${habitName}" on ${formattedDate}`;
          } else {
            count = completedSet.size;
            if (count > 0) {
              const denom = activeTasksCount > 0 ? activeTasksCount : count;
              const ratio = count / denom;
              if (ratio >= 0.8) intensity = 4;
              else if (ratio >= 0.5) intensity = 3;
              else if (ratio >= 0.25) intensity = 2;
              else intensity = 1;
            }
            tooltip = count > 0
              ? `${count} ${count === 1 ? 'completion' : 'completions'} on ${formattedDate}`
              : `No completions on ${formattedDate}`;
          }

          if (!isFuture) {
            elapsedDays++;
            totalCompletions += count;
            if (count > 0) {
              activeDays++;
              runningStreak++;
              if (runningStreak > longestStreak) longestStreak = runningStreak;
            } else {
              runningStreak = 0;
            }
          }

          week.push({
            date: dateStr,
            formattedDate,
            count,
            intensity,
            isToday,
            isFuture,
            isOutsideYear: false,
            tooltip
          });
        }

        cursor.setDate(cursor.getDate() + 1);
      }

      weeks.push(week);
      weekIndex++;
    }

    this.yearlyHeatmapWeeks = weeks;
    this.yearlyHeatmapMonths = months;
    this.yearlyHeatmapStats = {
      totalCompletions,
      activeDays,
      longestStreak,
      completionRate: elapsedDays > 0 ? Math.round((activeDays / elapsedDays) * 100) : 0
    };
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
