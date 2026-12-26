import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { appConfig } from './app.config';
import { Clock } from './core/clock';

const USER = { name: 'Ana', email: 'ana@example.com', picture: '' };
const TASK = {
  id: 't1',
  title: 'File taxes',
  list: 'Home',
  due: '2026-03-02',
  overdue: false,
  priority: 'high',
  priority_chosen: false,
  link: '',
};

describe('App', () => {
  let http: HttpTestingController;
  let page: HTMLElement;
  let settle: () => Promise<unknown>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    TestBed.inject(Clock).now.set(new Date(2026, 2, 2, 8, 0));
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
    settle = async () => {
      await new Promise((done) => setTimeout(done));
      fixture.detectChanges();
    };
  });

  const get = (path: string) => http.expectOne((request) => request.url === path);

  async function signIn() {
    get('/api/auth/me').flush({ user: USER });
    await settle();
  }

  it('offers Google sign-in when signed out', async () => {
    get('/api/auth/me').flush({ user: null });
    await settle();
    expect(page.querySelector('a.google')?.getAttribute('href')).toBe('/api/auth/login');
  });

  it('greets the user and sums up the day, even when one part fails', async () => {
    await signIn();
    get('/api/calendar').flush({ events: [] });
    get('/api/tasks').flush({ tasks: [TASK] });
    get('/api/weather').flush({ weather: null });
    get('/api/emails').flush(
      { code: 'google_reconnect' },
      { status: 403, statusText: 'Forbidden' },
    );
    await settle();
    expect(page.querySelector('h1')?.textContent).toBe('Good morning, Ana');
    expect(page.querySelector('.summary')?.textContent).toBe(
      'Nothing on your calendar today. 1 task due.',
    );
    expect(page.querySelector('app-email-widget')?.textContent).toContain('Reconnect Google');
    expect(page.querySelector('app-task-widget')?.textContent).toContain('Due today');
    expect(page.querySelector('app-weather-widget form')).toBeTruthy();
  });

  it('puts the select back when a priority cannot be saved', async () => {
    await signIn();
    get('/api/tasks').flush({ tasks: [TASK] });
    await settle();
    const select = page.querySelector<HTMLSelectElement>('app-task-widget select')!;
    select.value = 'low';
    select.dispatchEvent(new Event('change'));
    const request = get('/api/tasks/t1/priority');
    expect(request.request.body).toEqual({ level: 'low' });
    request.flush(null, { status: 500, statusText: 'Error' });
    await settle();
    expect(select.value).toBe('');
    expect(page.querySelector('.failed')).toBeTruthy();
  });

  it('stays signed in until disconnecting succeeds', async () => {
    await signIn();
    const button = page.querySelector<HTMLButtonElement>('dialog .button')!;
    button.click();
    get('/api/auth/account').flush(null, { status: 502, statusText: 'Bad Gateway' });
    await settle();
    expect(page.querySelector('dialog [role=alert]')?.textContent).toContain('nothing was deleted');
    button.click();
    get('/api/auth/account').flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(page.querySelector('app-login')).toBeTruthy();
  });

  it('returns to sign-in when the session has ended', async () => {
    await signIn();
    get('/api/emails').flush(
      { code: 'not_authenticated' },
      { status: 403, statusText: 'Forbidden' },
    );
    await settle();
    expect(page.querySelector('app-login')).toBeTruthy();
  });
});
