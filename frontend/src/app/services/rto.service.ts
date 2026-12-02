import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AttendanceStatus, Holiday, HolidayKind, MonthlyData, YtdData } from '../models/rto.models';

/** API client. The Authorization header is added by authInterceptor. */
@Injectable({ providedIn: 'root' })
export class RtoService {
  private readonly api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getMonthlyData(year: number, month: number): Observable<MonthlyData> {
    return this.http.get<MonthlyData>(`${this.api}/attendance`, { params: new HttpParams({ fromObject: { year, month } }) });
  }

  getYtdData(year: number, month: number): Observable<YtdData> {
    return this.http.get<YtdData>(`${this.api}/attendance/ytd`, { params: new HttpParams({ fromObject: { year, month } }) });
  }

  setStatus(date: string, status: AttendanceStatus): Observable<{ success: boolean; date: string; status: AttendanceStatus }> {
    return this.http.post<{ success: boolean; date: string; status: AttendanceStatus }>(
      `${this.api}/attendance/checkin`, { date, status }
    );
  }

  removeAttendance(date: string): Observable<{ success: boolean; date: string }> {
    return this.http.delete<{ success: boolean; date: string }>(`${this.api}/attendance/${date}`);
  }

  saveHoliday(date: string, name: string, kind: HolidayKind): Observable<{ success: boolean; date: string; name: string; kind: HolidayKind }> {
    return this.http.post<{ success: boolean; date: string; name: string; kind: HolidayKind }>(`${this.api}/holidays`, { date, name, kind });
  }

  removeHoliday(date: string): Observable<{ success: boolean; date: string }> {
    return this.http.delete<{ success: boolean; date: string }>(`${this.api}/holidays/${date}`);
  }

  getHolidays(year: number): Observable<Holiday[]> {
    return this.http.get<Holiday[]>(`${this.api}/holidays`, { params: new HttpParams({ fromObject: { year } }) });
  }
}
