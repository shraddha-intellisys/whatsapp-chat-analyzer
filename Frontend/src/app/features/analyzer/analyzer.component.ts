import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewChecked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js/auto';
import { finalize } from 'rxjs/operators';
import { ApiService, AnalyzeResponse } from '../../core/api.service';

@Component({
  selector: 'app-analyzer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './analyzer.component.html',
  styleUrls: ['./analyzer.component.css'],
})
export class AnalyzerComponent implements AfterViewChecked {
  @ViewChild('barCanvas', { static: false })
  barCanvas?: ElementRef<HTMLCanvasElement>;

  loading = false;
  error: string | null = null;

  selectedFile: File | null = null;
  result: AnalyzeResponse | null = null;

  private chart: Chart | null = null;

  // ✅ This prevents repeated rendering on every change detection cycle
  private chartRenderedForCurrentResult = false;

  constructor(private api: ApiService) {}

  onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;

    this.error = null;
    this.result = null;
    this.selectedFile = null;

    // reset chart state
    this.chartRenderedForCurrentResult = false;
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    if (!input.files || input.files.length === 0) return;
    this.selectedFile = input.files[0];
  }

  analyze() {
  if (!this.selectedFile) return;

  this.error = null;

  let loaderTimer = setTimeout(() => {
    this.loading = true;
  }, 200); // show loader only if task takes >200ms

  this.api.analyzeChat(this.selectedFile)
    .pipe(finalize(() => {
      clearTimeout(loaderTimer);
      this.loading = false;
    }))
    .subscribe({
      next: (res) => {
        this.result = res;
        this.chartRenderedForCurrentResult = false;
      },
      error: (err) => {
        this.error = err?.error?.error || 'Analyze failed';
      },
    });
}


  // ✅ Runs after Angular updates the view.
  // When result becomes non-null, *ngIf renders canvas and ViewChild becomes available.
  ngAfterViewChecked(): void {
    if (!this.result) return;
    if (this.chartRenderedForCurrentResult) return;
    if (!this.barCanvas?.nativeElement) return;
    if (!this.result.dayWise || this.result.dayWise.length === 0) return;

    this.chartRenderedForCurrentResult = true;
    this.renderChart();
  }

  private renderChart() {
    if (!this.result || !this.barCanvas?.nativeElement) return;

    console.time('ChartRender');

    const labels = this.result.dayWise.map((d) => d.date);
    const active = this.result.dayWise.map((d) => d.activeUsersCount);
    const joined = this.result.dayWise.map((d) => d.newUsersCount);

    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    this.chart = new Chart(this.barCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Active users (messaging)',
            data: active,
            backgroundColor: 'rgba(31,119,180,0.85)',
          },
          {
            label: 'New users joined',
            data: joined,
            backgroundColor: 'rgba(255,127,14,0.85)',
          },
        ],
      },
      options: {
        responsive: true,
        animation: false, // ✅ fast even on slower systems
      },
    });

    console.timeEnd('ChartRender');
  }
}
