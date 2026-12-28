'use client';

import { Pencil, Trash2 } from 'lucide-react';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import DetailSheet, { Fact, Facts } from '@/components/ui/DetailSheet';
import Menu from '@/components/ui/Menu';
import ProgressBar from '@/components/ui/ProgressBar';
import { toPaise } from '@/lib/amount';
import { fullDay } from '@/lib/dates';
import { investmentCard, investmentTitle, isFund, isMonthly, maturityValue, monthsSoFar, timeLeft } from '@/lib/investments';
import type { Investment } from '@/types';
import { investmentCaption } from './InvestmentCard';

export default function InvestmentDetails({
  investment: inv, onClose, onEdit, onValue, onDelete,
}: {
  investment: Investment;
  onClose: () => void;
  onEdit: () => void;
  onValue: () => void;
  onDelete: () => void;
}) {
  const c = investmentCard(inv);
  const title = investmentTitle(inv);
  const monthly = isMonthly(inv);
  const months = monthsSoFar(inv);
  const principal = inv.principal ?? 0;
  const maturity = inv.maturityAmount ?? 0;
  const fund = isFund(inv.type);
  const rate = inv.interestRate ?? 0;
  const estimate = fund && monthly && rate > 0 && !c.matured ? maturityValue(inv.type, inv.monthlyAmount!, inv.durationMonths ?? 0, rate) : 0;

  return (
    <DetailSheet
      title={title}
      onClose={onClose}
      menu={
        <Menu
          label={`Actions for ${title}`}
          items={[
            { label: 'Edit', icon: Pencil, onSelect: onEdit },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: onDelete },
          ]}
        />
      }
      footer={
        <>
          <Button type="button" variant={c.value ? 'secondary' : 'primary'} onClick={onEdit}>Edit</Button>
          {c.value && (
            <Button type="button" onClick={onValue}>{c.value === 'add' ? 'Add value' : 'Update value'}</Button>
          )}
        </>
      }
    >
      <p className="text-text-secondary">{investmentCaption(inv)}</p>
      <HeroAmount value={c.amount} />
      <p className="text-caption text-text-secondary">{c.word}</p>
      {c.bar !== undefined && (
        <>
          <ProgressBar className="mb-2 mt-3" label={monthly ? 'Months so far' : 'Time so far'} value={c.bar} />
          <div className="flex justify-between gap-3 text-caption text-text-secondary">
            {monthly ? <span>{c.progress}</span> : <span>{inv.startDate && fullDay(inv.startDate)}</span>}
            {!monthly && <span>{inv.maturityDate && fullDay(inv.maturityDate)}</span>}
          </div>
        </>
      )}
      {c.soon && <p className="mt-2 font-medium">{c.soon}</p>}
      {c.matured && <p className="mt-2 text-text-secondary">{c.note}</p>}

      <div className="mt-4">
        <Facts>
          {monthly ? (
            <>
              <Fact label="Each month"><Amount value={inv.monthlyAmount!} /></Fact>
              <Fact label="Months so far">{months}{inv.durationMonths ? ` of ${inv.durationMonths}` : ''}</Fact>
              {/* Payments are not recorded, so this is only what they would add up to. */}
              <Fact label="Put in, if no month was missed"><Amount value={toPaise(inv.monthlyAmount! * months)} /></Fact>
              {!fund && maturity > 0 && <Fact label="At maturity"><Amount value={maturity} /></Fact>}
              {inv.maturityDate && <Fact label={c.matured ? 'Ended' : 'Ends'}>{fullDay(inv.maturityDate)}</Fact>}
            </>
          ) : (
            <>
              {c.word !== 'deposited' && c.word !== 'put in' && <Fact label="Put in"><Amount value={principal} /></Fact>}
              {!fund && maturity > 0 && maturity !== principal && (
                <>
                  <Fact label="At maturity"><Amount value={maturity} /></Fact>
                  {maturity > principal && <Fact label="Interest by then"><Amount value={toPaise(maturity - principal)} /></Fact>}
                </>
              )}
              {c.extra?.on !== undefined && <Fact label={c.extra.before!}><Amount value={c.extra.amount} /></Fact>}
              {inv.maturityDate && !c.matured && <Fact label="Time left">{timeLeft(inv.maturityDate).replace(/ left$/, '')}</Fact>}
              {c.matured && inv.maturityDate && <Fact label="Ended">{fullDay(inv.maturityDate)}</Fact>}
            </>
          )}
          {rate > 0 && <Fact label={fund ? 'Expected rate' : 'Rate'}>{rate}% a year</Fact>}
          {inv.institution && <Fact label="Bank or provider">{inv.institution}</Fact>}
        </Facts>
      </div>
      {estimate > 0 && (
        <p className="mt-3 text-caption text-text-secondary">
          Estimate at the end: <Amount value={Math.round(estimate)} />, if it grew {rate}% every year. Real returns go up and down.
        </p>
      )}
    </DetailSheet>
  );
}
