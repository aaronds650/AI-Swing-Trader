import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X, Filter } from "lucide-react";
import type { AlertFilters } from "@shared/schema";

interface AlertFiltersBarProps {
  filters: AlertFilters;
  onFilterChange: (filters: AlertFilters) => void;
  onClear: () => void;
}

export function AlertFiltersBar({ filters, onFilterChange, onClear }: AlertFiltersBarProps) {
  const hasActiveFilters = 
    filters.direction !== 'all' || 
    filters.timeframe !== 'all' || 
    filters.agreement !== 'all' || 
    filters.originatingAI !== 'all';

  const activeFilterCount = [
    filters.direction !== 'all',
    filters.timeframe !== 'all',
    filters.agreement !== 'all',
    filters.originatingAI !== 'all',
  ].filter(Boolean).length;

  return (
    <div className="flex items-center gap-3 flex-wrap" data-testid="alert-filters">
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Filter className="h-4 w-4" />
        <span>Filters</span>
        {activeFilterCount > 0 && (
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            {activeFilterCount}
          </Badge>
        )}
      </div>

      <Select
        value={filters.direction || 'all'}
        onValueChange={(value) => onFilterChange({ ...filters, direction: value as AlertFilters['direction'] })}
      >
        <SelectTrigger className="w-[100px] h-8 text-xs" data-testid="filter-direction">
          <SelectValue placeholder="Direction" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="long">Long</SelectItem>
          <SelectItem value="short">Short</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.timeframe || 'all'}
        onValueChange={(value) => onFilterChange({ ...filters, timeframe: value as AlertFilters['timeframe'] })}
      >
        <SelectTrigger className="w-[100px] h-8 text-xs" data-testid="filter-timeframe">
          <SelectValue placeholder="Timeframe" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="daily">Daily</SelectItem>
          <SelectItem value="4h">4H</SelectItem>
          <SelectItem value="1h">1H</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.originatingAI || 'all'}
        onValueChange={(value) => onFilterChange({ ...filters, originatingAI: value as AlertFilters['originatingAI'] })}
      >
        <SelectTrigger className="w-[100px] h-8 text-xs" data-testid="filter-ai">
          <SelectValue placeholder="AI" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All AI</SelectItem>
          <SelectItem value="openai">OpenAI</SelectItem>
          <SelectItem value="grok">Grok</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.agreement === true ? 'agree' : filters.agreement === false ? 'disagree' : 'all'}
        onValueChange={(value) => {
          const agreement = value === 'agree' ? true : value === 'disagree' ? false : 'all';
          onFilterChange({ ...filters, agreement });
        }}
      >
        <SelectTrigger className="w-[120px] h-8 text-xs" data-testid="filter-agreement">
          <SelectValue placeholder="Agreement" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Reviews</SelectItem>
          <SelectItem value="agree">AI Agrees</SelectItem>
          <SelectItem value="disagree">AI Concerns</SelectItem>
        </SelectContent>
      </Select>

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="h-8 px-2 text-xs text-muted-foreground"
          data-testid="button-clear-filters"
        >
          <X className="h-3 w-3 mr-1" />
          Clear
        </Button>
      )}
    </div>
  );
}
