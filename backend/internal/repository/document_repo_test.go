package repository

import (
	"reflect"
	"testing"
)

func TestDeduplicateIDs(t *testing.T) {
	tests := []struct {
		name string
		in   []int64
		want []int64
	}{
		{name: "empty", in: []int64{}, want: []int64{}},
		{name: "unique", in: []int64{1, 2, 3}, want: []int64{1, 2, 3}},
		{name: "with duplicates preserves first-seen order", in: []int64{3, 1, 3, 2, 1}, want: []int64{3, 1, 2}},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := deduplicateIDs(tc.in)
			if !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("deduplicateIDs(%v) = %v, want %v", tc.in, got, tc.want)
			}
		})
	}
}
