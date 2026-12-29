import { describe, expect, it } from 'vitest';
import { parseRoute } from './router';

describe('parseRoute', () => {
  it('识别首页', () => {
    expect(parseRoute('/')).toEqual({ name: 'home' });
    expect(parseRoute('///')).toEqual({ name: 'home' });
  });

  it('解析题库筛选查询', () => {
    const route = parseRoute('/bank?kp=kp-func&type=choice&difficulty=basic&q=%E5%AF%BC%E6%95%B0&page=2');
    expect(route.name).toBe('bank');
    if (route.name === 'bank') {
      expect(route.query.get('kp')).toBe('kp-func');
      expect(route.query.get('type')).toBe('choice');
      expect(route.query.get('page')).toBe('2');
    }
  });

  it('解析题目详情', () => {
    expect(parseRoute('/questions/analytic-01')).toEqual({ name: 'question', id: 'analytic-01' });
  });

  it('解析方法卡片与定位卡片路由', () => {
    expect(parseRoute('/methods')).toEqual({ name: 'methods' });
    expect(parseRoute('/methods/method-03')).toEqual({ name: 'methods', id: 'method-03' });
  });

  it('解析刷题、错题本与统计路由', () => {
    expect(parseRoute('/practice')).toEqual({ name: 'practice' });
    expect(parseRoute('/library?tab=favorites')).toEqual({ name: 'library', tab: 'favorites' });
    expect(parseRoute('/library?tab=wrong')).toEqual({ name: 'library', tab: 'wrong' });
    expect(parseRoute('/library')).toEqual({ name: 'library', tab: 'wrong' });
    expect(parseRoute('/stats')).toEqual({ name: 'stats' });
  });

  it('解析管理后台路由', () => {
    expect(parseRoute('/admin')).toEqual({ name: 'admin' });
  });

  it('解析服务条款与隐私政策路由', () => {
    expect(parseRoute('/terms')).toEqual({ name: 'legal', kind: 'terms' });
    expect(parseRoute('/privacy')).toEqual({ name: 'legal', kind: 'privacy' });
  });

  it('未知路径降级为 404', () => {
    expect(parseRoute('/unknown')).toEqual({ name: 'not-found' });
  });
});
