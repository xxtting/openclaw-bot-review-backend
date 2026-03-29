import { NextRequest, NextResponse } from 'next/server';

// 飞书Bitable配置
const BITABLE_CONFIG = {
  appToken: process.env.LOBSTER_ARMY_BITABLE_APP_TOKEN || 'W0Khbl3ScaL6lQsle06ckfCknj6',
  tableId: process.env.LOBSTER_ARMY_BITABLE_TABLE_ID || 'tblehLPjqEv0T3om',
};

/**
 * 获取团队成员状态
 * GET /api/team/members
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const legionId = searchParams.get('legionId');

    if (!legionId) {
      return NextResponse.json(
        { error: 'Missing required parameter: legionId' },
        { status: 400 }
      );
    }

    // TODO: 实现从飞书获取团队成员逻辑
    // 这里返回模拟数据
    const mockMembers = [
      {
        userId: 'user_001',
        name: '张三',
        role: 'leader',
        status: 'online',
        legionId,
        taskCount: 5,
        completedCount: 3,
      },
      {
        userId: 'user_002',
        name: '李四',
        role: 'member',
        status: 'offline',
        legionId,
        taskCount: 3,
        completedCount: 1,
      },
    ];

    return NextResponse.json({
      success: true,
      data: mockMembers,
    });
  } catch (error) {
    console.error('Error fetching team members:', error);
    return NextResponse.json(
      { error: 'Failed to fetch team members' },
      { status: 500 }
    );
  }
}

/**
 * 更新团队成员状态
 * PATCH /api/team/members
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, status } = body;

    if (!userId || !status) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, status' },
        { status: 400 }
      );
    }

    // TODO: 实现更新成员状态逻辑

    return NextResponse.json({
      success: true,
      message: 'Member status updated successfully',
    });
  } catch (error) {
    console.error('Error updating member status:', error);
    return NextResponse.json(
      { error: 'Failed to update member status' },
      { status: 500 }
    );
  }
}
