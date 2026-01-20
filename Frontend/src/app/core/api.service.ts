import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AnalyzeResponse {
  window: { start: string; end: string };
  dayWise: { date: string; activeUsersCount: number; newUsersCount: number }[];
  active4of7: { user: string; activeDays: number }[];
  meta: { totalParsed: number };
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private baseUrl = 'http://localhost:5000/api';

  constructor(private http: HttpClient) {}

  analyzeChat(file: File): Observable<AnalyzeResponse> {
    const form = new FormData();
    form.append('chatFile', file);
    return this.http.post<AnalyzeResponse>(`${this.baseUrl}/analyze`, form);
  }
}
