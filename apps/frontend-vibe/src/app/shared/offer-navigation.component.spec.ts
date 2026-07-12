import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthStore } from '../core/auth.store';
import { OfferNavigationComponent } from './offer-navigation.component';

describe('OfferNavigationComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OfferNavigationComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows only role-appropriate offer views', () => {
    const auth = TestBed.inject(AuthStore);
    auth.selectActor('reviewer.riley');
    const fixture = TestBed.createComponent(OfferNavigationComponent);
    fixture.componentRef.setInput('offerId', 'offer-1');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Overview');
    expect(text).toContain('Offer');
    expect(text).toContain('Review & checks');
    expect(text).toContain('Trace');
    expect(text).not.toContain('Sources');
    expect(text).not.toContain('Exports');
  });
});
